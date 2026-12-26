from django.conf import settings
from django.db import models
from django.utils import timezone


class Group(models.Model):
    teacher = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="study_groups")
    name = models.CharField(max_length=100)
    subject = models.CharField(max_length=100)
    monthly_price = models.PositiveIntegerField()
    lesson_days = models.CharField(max_length=100, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.name


class Student(models.Model):
    class Status(models.TextChoices):
        ACTIVE = "active", "Faol"
        STOPPED = "stopped", "To'xtagan"

    group = models.ForeignKey(Group, on_delete=models.CASCADE, related_name="students")
    full_name = models.CharField(max_length=150)
    phone = models.CharField(max_length=20, blank=True)
    parent_phone = models.CharField(max_length=20, blank=True)
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.ACTIVE)
    joined_at = models.DateField(default=timezone.localdate)

    def __str__(self):
        return self.full_name


class Lesson(models.Model):
    group = models.ForeignKey(Group, on_delete=models.CASCADE, related_name="lessons")
    date = models.DateField()
    topic = models.CharField(max_length=200, blank=True)
    homework = models.TextField(max_length=1000, blank=True)

    class Meta:
        ordering = ["-date"]

    def __str__(self):
        return f"{self.group} - {self.date}"


class Attendance(models.Model):
    class Status(models.TextChoices):
        PRESENT = "present", "Keldi"
        ABSENT = "absent", "Kelmadi"
        LATE = "late", "Kech qoldi"

    lesson = models.ForeignKey(Lesson, on_delete=models.CASCADE, related_name="attendances")
    student = models.ForeignKey(Student, on_delete=models.CASCADE, related_name="attendances")
    status = models.CharField(max_length=10, choices=Status.choices)
    homework_note = models.CharField(max_length=500, blank=True)
    homework_done = models.BooleanField(null=True, blank=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["lesson", "student"], name="one_attendance_per_lesson"),
        ]


class Payment(models.Model):
    student = models.ForeignKey(Student, on_delete=models.CASCADE, related_name="payments")
    amount = models.PositiveIntegerField()
    month = models.DateField()
    paid_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-paid_at"]
