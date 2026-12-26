import json
import os
from datetime import timedelta

from django.utils import timezone
from google import genai
from google.genai import types

from .billing import student_debt
from .models import Attendance
from .texts import is_russian, say

NAME_PLACEHOLDER = "{ISM}"

STATUS_LABELS = {
    Attendance.Status.PRESENT: "keldi",
    Attendance.Status.LATE: "kech qoldi",
    Attendance.Status.ABSENT: "kelmadi",
}

DONE_LABELS = {True: "ha", False: "yo'q", None: "tekshirilmagan"}

INSTRUCTION = f"""
Sen o'quv markazi ustozining yordamchisisan.
Ota-onaga yuboriladigan qisqa haftalik hisobot yoz.

Qoidalar:
- Faqat o'zbek tilida, lotin alifbosida yoz.
- O'quvchi ismi o'rniga aynan {NAME_PLACEHOLDER} deb yoz.
- Faqat berilgan ma'lumotdan foydalan, hech narsa o'ylab topma.
- Bizda faqat davomat, dars mavzusi, uy vazifa va to'lov bor. Baho, xulq yoki faollik haqida hech narsa yozma.
- Uy vazifa haqida faqat "vazifa_bajarildi" maydoniga qarab yoz. U "tekshirilmagan" bo'lsa, bajardi yoki bajarmadi dema.
- Vazifa "yo'q" bo'lsa, qaysi vazifa bajarilmaganini aytib, uyda nazorat qilishni muloyim so'ra. "ha" bo'lsa, qisqa maqta.
- Mavzu "ko'rsatilmagan" bo'lsa, mavzuni tilga olma.
- 3-5 gap, samimiy va hurmatli ohangda.
- Darsni qoldirgan bo'lsa, muloyim tarzda e'tibor qaratishni so'ra.
- To'lov qarzi bo'lsa, oxirida bir gap bilan muloyim eslat.
- Salomlashish bilan boshla, ustoz nomidan imzo qo'yma.
"""

INSTRUCTION_RU = f"""
Ты помощник преподавателя учебного центра.
Напиши короткий недельный отчёт для родителей ученика.

Правила:
- Пиши только на русском языке. Данные приходят на узбекском, переведи их.
- Вместо имени ученика пиши ровно {NAME_PLACEHOLDER} и только в именительном падеже.
- Не указывай пол ученика: пиши "{NAME_PLACEHOLDER} на уроке", "был пропуск урока", а не "пришёл", "пришла" или "пропустил(а)".
- Используй только переданные данные, ничего не придумывай.
- У нас есть только посещаемость, тема урока, домашнее задание и оплата. Не пиши об оценках, поведении или активности.
- О домашнем задании пиши только по полю "vazifa_bajarildi". Если там "tekshirilmagan", не говори, сделано оно или нет.
- Если там "yo'q", назови невыполненное задание и мягко попроси проконтролировать дома. Если "ha", коротко похвали.
- Если тема "ko'rsatilmagan", не упоминай тему.
- 3-5 предложений, тёплый и уважительный тон, обращение на "вы".
- Если урок пропущен, мягко попроси обратить на это внимание.
- Если есть долг по оплате, мягко напомни о нём одним предложением в конце.
- Начни с приветствия, подпись преподавателя не ставь.
"""


def build_report_data(student):
    today = timezone.localdate()
    week_ago = today - timedelta(days=7)

    week_lessons = student.group.lessons.filter(date__gte=week_ago, date__lte=today).order_by("date")
    marks = {mark.lesson_id: mark for mark in Attendance.objects.filter(student=student, lesson__in=week_lessons)}

    lessons = []
    for lesson in week_lessons:
        mark = marks.get(lesson.id)
        item = {
            "sana": str(lesson.date),
            "mavzu": lesson.topic or "ko'rsatilmagan",
            "holat": STATUS_LABELS.get(mark.status, "belgilanmagan") if mark else "belgilanmagan",
        }
        homework = " ".join(filter(None, [lesson.homework, mark.homework_note if mark else ""]))
        if homework:
            item["uy_vazifa"] = homework
            item["vazifa_bajarildi"] = DONE_LABELS[mark.homework_done if mark else None]
        lessons.append(item)

    debt = student_debt(student)

    return {
        "fan": student.group.subject,
        "hafta_darslari": lessons,
        "umumiy_qarz_som": debt,
    }


def generate_report(student):
    data = build_report_data(student)

    if not data["hafta_darslari"]:
        return None, data

    client = genai.Client(api_key=os.environ["GEMINI_API_KEY"])
    response = client.models.generate_content(
        model=os.getenv("GEMINI_MODEL", "gemini-2.5-flash"),
        contents=json.dumps(data, ensure_ascii=False),
        config=types.GenerateContentConfig(
            system_instruction=INSTRUCTION_RU if is_russian() else INSTRUCTION,
            temperature=0.4,
        ),
    )

    first_name = student.full_name.split()[0]
    text = (response.text or "").strip().replace(NAME_PLACEHOLDER, first_name)
    teacher = student.group.teacher
    signature = say("Hurmat bilan, ustoz {name}", name=teacher.first_name or teacher.username)
    return f"{text}\n\n{signature}", data
