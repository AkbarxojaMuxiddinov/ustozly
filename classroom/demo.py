import secrets
from datetime import timedelta

from django.contrib.auth import get_user_model
from django.utils import timezone

from .billing import month_price, months_since
from .models import Attendance, Group, Lesson, Payment, Student

User = get_user_model()

DEMO_PREFIX = "demo_"
DAYS = ["Du", "Se", "Cho", "Pa", "Ju", "Sha", "Ya"]

GROUPS = [
    {
        "name": "IELTS 1",
        "subject": "Ingliz tili",
        "price": 500000,
        "students": ["Aziza Rahimova", "Bekzod Aliyev", "Dilnoza Karimova", "Jasur Toshmatov",
                     "Kamola Yusupova", "Laziz Umarov", "Madina Saidova", "Otabek Nazarov"],
        "lessons": [
            ("Present Perfect", "Workbook 24-bet, 1-3 mashqlar"),
            ("Past Simple", "20 ta fe'lning o'tgan zamon shaklini yodlash"),
            ("Reading: Travel", "Matnni o'qib, 5 ta savolga javob yozish"),
        ],
    },
    {
        "name": "Matematika 7",
        "subject": "Matematika",
        "price": 400000,
        "students": ["Sardor Qodirov", "Nilufar Ergasheva", "Umid Xolmatov", "Zarina Hamidova", "Temur Abdullayev"],
        "lessons": [
            ("Kasrlarni qo'shish", "Darslik 45-bet, 120-125 misollar"),
            ("Tenglamalar", "10 ta tenglama yechish"),
        ],
    },
]

PATTERN = ["present", "present", "late", "present", "absent", "present", "present", "present"]


def remove_old_demos():
    yesterday = timezone.now() - timedelta(days=1)
    User.objects.filter(username__startswith=DEMO_PREFIX, date_joined__lt=yesterday).delete()


def fill_group(teacher, data, today):
    lesson_dates = [today - timedelta(days=2 * (len(data["lessons"]) - number)) for number in range(len(data["lessons"]))]
    days = sorted({DAYS[day.weekday()] for day in lesson_dates + [today]}, key=DAYS.index)

    group = Group.objects.create(
        teacher=teacher,
        name=data["name"],
        subject=data["subject"],
        monthly_price=data["price"],
        lesson_days="-".join(days),
    )

    started = (today.replace(day=1) - timedelta(days=40)).replace(day=1)
    students = [Student.objects.create(group=group, full_name=name, joined_at=started) for name in data["students"]]

    for number, (topic, homework) in enumerate(data["lessons"]):
        lesson = Lesson.objects.create(group=group, date=lesson_dates[number], topic=topic, homework=homework)
        checked = number < len(data["lessons"]) - 1
        for index, student in enumerate(students):
            status = PATTERN[(index + number) % len(PATTERN)]
            done = None
            if checked:
                done = status != "absent" and (index + number) % 4 != 1
            Attendance.objects.create(lesson=lesson, student=student, status=status, homework_done=done)

    this_month = today.replace(day=1)
    for index, student in enumerate(students):
        for month in months_since(student, today):
            if month == this_month and index % 3 == 1:
                continue
            Payment.objects.create(student=student, amount=month_price(student, month), month=month)


def create_demo_teacher(first_name):
    remove_old_demos()
    teacher = User(username=f"{DEMO_PREFIX}{secrets.token_hex(4)}", first_name=first_name)
    teacher.set_unusable_password()
    teacher.save()

    today = timezone.localdate()
    for data in GROUPS:
        fill_group(teacher, data, today)
    return teacher
