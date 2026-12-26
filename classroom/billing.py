import calendar

from django.db.models import Sum
from django.utils import timezone

from .models import Payment


def month_price(student, month):
    price = student.group.monthly_price
    joined = student.joined_at
    if (joined.year, joined.month) != (month.year, month.month) or joined.day == 1:
        return price
    days = calendar.monthrange(month.year, month.month)[1]
    left = days - joined.day + 1
    return round(price * left / days / 1000) * 1000


def months_since(student, today):
    month = student.joined_at.replace(day=1)
    last = today.replace(day=1)
    while month <= last:
        yield month
        month = (month.replace(day=28) + timezone.timedelta(days=4)).replace(day=1)


def student_debt(student, paid_total=None, today=None):
    today = today or timezone.localdate()
    if paid_total is None:
        paid_total = Payment.objects.filter(student=student).aggregate(total=Sum("amount"))["total"] or 0
    expected = sum(month_price(student, month) for month in months_since(student, today))
    return max(expected - paid_total, 0)
