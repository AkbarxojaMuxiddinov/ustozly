from django.utils import timezone
from rest_framework import serializers

from .models import Attendance, Group, Lesson, Payment, Student
from .texts import say


class GroupSerializer(serializers.ModelSerializer):
    student_count = serializers.IntegerField(read_only=True)

    class Meta:
        model = Group
        fields = ["id", "name", "subject", "monthly_price", "lesson_days", "student_count", "created_at"]


class StudentSerializer(serializers.ModelSerializer):
    class Meta:
        model = Student
        fields = ["id", "group", "full_name", "phone", "parent_phone", "status", "joined_at"]

    def validate_group(self, group):
        if group.teacher != self.context["request"].user:
            raise serializers.ValidationError(say("Bu guruh sizga tegishli emas."))
        return group

    def validate_joined_at(self, joined_at):
        if joined_at > timezone.localdate():
            raise serializers.ValidationError(say("Kelajakdagi sanani tanlab bo'lmaydi."))
        return joined_at


class LessonSerializer(serializers.ModelSerializer):
    class Meta:
        model = Lesson
        fields = ["id", "group", "date", "topic", "homework"]

    def validate_date(self, date):
        if date > timezone.localdate():
            raise serializers.ValidationError(say("Kelajakdagi sanani tanlab bo'lmaydi."))
        return date

    def validate_group(self, group):
        if group.teacher != self.context["request"].user:
            raise serializers.ValidationError(say("Bu guruh sizga tegishli emas."))
        return group


class AttendanceItemSerializer(serializers.Serializer):
    student = serializers.IntegerField()
    status = serializers.ChoiceField(choices=Attendance.Status.choices)
    homework_note = serializers.CharField(max_length=500, required=False, allow_blank=True, default="")
    homework_done = serializers.BooleanField(required=False, allow_null=True, default=None)


class MarkAttendanceSerializer(serializers.Serializer):
    items = AttendanceItemSerializer(many=True)

    def validate_items(self, items):
        lesson = self.context["lesson"]
        group_student_ids = set(lesson.group.students.values_list("id", flat=True))
        for item in items:
            if item["student"] not in group_student_ids:
                raise serializers.ValidationError(say("O'quvchi {id} bu guruhda yo'q.", id=item["student"]))
        return items


class AttendanceSerializer(serializers.ModelSerializer):
    student_name = serializers.CharField(source="student.full_name", read_only=True)

    class Meta:
        model = Attendance
        fields = ["id", "student", "student_name", "status", "homework_note", "homework_done"]


class PaymentSerializer(serializers.ModelSerializer):
    class Meta:
        model = Payment
        fields = ["id", "student", "amount", "month", "paid_at"]

    def validate_student(self, student):
        if student.group.teacher != self.context["request"].user:
            raise serializers.ValidationError(say("Bu o'quvchi sizga tegishli emas."))
        return student

    def validate_month(self, month):
        return month.replace(day=1)
