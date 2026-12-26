from datetime import timedelta

from django.db import transaction
from django.db.models import Count, Q, Sum
from django.utils import timezone
from google.genai.errors import APIError
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.views import APIView

from .ai_report import generate_report
from .billing import month_price, student_debt
from .models import Attendance, Group, Lesson, Payment, Student
from .serializers import (
    AttendanceSerializer,
    GroupSerializer,
    LessonSerializer,
    MarkAttendanceSerializer,
    PaymentSerializer,
    StudentSerializer,
)
from .texts import say


class GroupViewSet(viewsets.ModelViewSet):
    serializer_class = GroupSerializer
    search_fields = ["name", "subject"]

    def get_queryset(self):
        return (
            Group.objects.filter(teacher=self.request.user)
            .annotate(student_count=Count("students", filter=Q(students__status=Student.Status.ACTIVE)))
            .order_by("name")
        )

    def perform_create(self, serializer):
        serializer.save(teacher=self.request.user)


class StudentViewSet(viewsets.ModelViewSet):
    serializer_class = StudentSerializer
    filterset_fields = ["group", "status"]
    search_fields = ["full_name", "phone"]

    def get_queryset(self):
        return Student.objects.filter(group__teacher=self.request.user).select_related("group").order_by("full_name")

    @action(detail=True, methods=["post"])
    def report(self, request, pk=None):
        student = self.get_object()

        try:
            text, data = generate_report(student)
        except APIError:
            return Response(
                {"detail": say("AI hozir javob bermadi. Birozdan keyin qayta urinib ko'ring.")},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        if text is None:
            return Response(
                {"detail": say("Oxirgi 7 kunda bu guruhda dars bo'lmagan. Avval davomat belgilang.")},
                status=status.HTTP_400_BAD_REQUEST,
            )

        return Response({"student": student.full_name, "parent_phone": student.parent_phone, "report": text, "data": data})


class LessonViewSet(viewsets.ModelViewSet):
    serializer_class = LessonSerializer
    filterset_fields = ["group", "date"]

    def get_queryset(self):
        return Lesson.objects.filter(group__teacher=self.request.user)

    @action(detail=True, methods=["get", "post"])
    def attendance(self, request, pk=None):
        lesson = self.get_object()

        if request.method == "POST":
            serializer = MarkAttendanceSerializer(data=request.data, context={"lesson": lesson})
            serializer.is_valid(raise_exception=True)
            with transaction.atomic():
                for item in serializer.validated_data["items"]:
                    student_id = item.pop("student")
                    Attendance.objects.update_or_create(lesson=lesson, student_id=student_id, defaults=item)

        records = lesson.attendances.select_related("student")
        return Response(AttendanceSerializer(records, many=True).data)


class PaymentViewSet(viewsets.ModelViewSet):
    serializer_class = PaymentSerializer
    filterset_fields = ["student", "month"]
    http_method_names = ["get", "post", "delete"]

    def get_queryset(self):
        return Payment.objects.filter(student__group__teacher=self.request.user)


class DashboardView(APIView):
    def get(self, request):
        teacher = request.user
        today = timezone.localdate()
        month = today.replace(day=1)

        students = Student.objects.filter(group__teacher=teacher, status=Student.Status.ACTIVE).select_related("group")
        paid_total = dict(
            Payment.objects.filter(student__in=students).values_list("student").annotate(total=Sum("amount"))
        )
        collected = (
            Payment.objects.filter(student__group__teacher=teacher, month=month).aggregate(total=Sum("amount"))["total"]
            or 0
        )

        expected = 0
        debtors = []
        for student in students:
            expected += month_price(student, month)
            debt = student_debt(student, paid_total.get(student.id, 0), today)
            if debt:
                debtors.append({
                    "id": student.id,
                    "full_name": student.full_name,
                    "group": student.group.name,
                    "debt": debt,
                })

        attendance = Attendance.objects.filter(
            lesson__group__teacher=teacher,
            lesson__date__gte=today - timedelta(days=30),
        )
        total_marks = attendance.count()
        present_marks = attendance.exclude(status=Attendance.Status.ABSENT).count()

        return Response({
            "groups": Group.objects.filter(teacher=teacher).count(),
            "active_students": students.count(),
            "month": month,
            "expected_income": expected,
            "collected_income": collected,
            "debtors": sorted(debtors, key=lambda d: d["debt"], reverse=True),
            "attendance_rate_30d": round(present_marks * 100 / total_marks) if total_marks else None,
        })
