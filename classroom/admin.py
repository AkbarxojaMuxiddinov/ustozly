from django.contrib import admin

from .models import Attendance, Group, Lesson, Payment, Student


@admin.register(Group)
class GroupAdmin(admin.ModelAdmin):
    list_display = ["name", "subject", "teacher", "monthly_price"]
    list_filter = ["subject"]
    search_fields = ["name"]


@admin.register(Student)
class StudentAdmin(admin.ModelAdmin):
    list_display = ["full_name", "group", "phone", "status"]
    list_filter = ["status", "group"]
    search_fields = ["full_name", "phone"]


@admin.register(Lesson)
class LessonAdmin(admin.ModelAdmin):
    list_display = ["group", "date", "topic"]
    list_filter = ["group"]


@admin.register(Attendance)
class AttendanceAdmin(admin.ModelAdmin):
    list_display = ["lesson", "student", "status"]
    list_filter = ["status"]


@admin.register(Payment)
class PaymentAdmin(admin.ModelAdmin):
    list_display = ["student", "amount", "month", "paid_at"]
    list_filter = ["month"]
