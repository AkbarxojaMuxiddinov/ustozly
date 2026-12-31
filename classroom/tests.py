from datetime import date

from django.contrib.auth import get_user_model
from django.test import TestCase

from .billing import month_price, student_debt
from .models import Group, Payment, Student


class BillingTests(TestCase):
    def setUp(self):
        teacher = get_user_model().objects.create_user("teacher", password="safe-password-123")
        group = Group.objects.create(
            teacher=teacher,
            name="Python",
            subject="Programming",
            monthly_price=310000,
        )
        self.student = Student.objects.create(
            group=group,
            full_name="Ali",
            joined_at=date(2026, 12, 16),
        )

    def test_first_month_is_prorated(self):
        self.assertEqual(month_price(self.student, date(2026, 12, 1)), 160000)
        self.assertEqual(month_price(self.student, date(2027, 1, 1)), 310000)

    def test_payment_reduces_debt(self):
        Payment.objects.create(student=self.student, amount=100000, month=date(2026, 12, 1))
        self.assertEqual(student_debt(self.student, today=date(2027, 1, 15)), 370000)

    def test_debt_never_becomes_negative(self):
        Payment.objects.create(student=self.student, amount=500000, month=date(2026, 12, 1))
        self.assertEqual(student_debt(self.student, today=date(2026, 12, 31)), 0)
