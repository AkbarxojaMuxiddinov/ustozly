from django.utils.functional import lazy
from django.utils.translation import get_language

RUSSIAN = {
    "Parol kamida 8 ta belgidan iborat bo'lsin.": "Пароль должен быть не короче 8 символов.",
    "Bu parol juda keng tarqalgan, boshqasini tanlang.": "Этот пароль слишком распространён, выберите другой.",
    "Parol faqat raqamlardan iborat bo'lmasin.": "Пароль не должен состоять только из цифр.",
    "Parol login, ism yoki emailga juda o'xshash.": "Пароль слишком похож на логин, имя или email.",
    "Agar bu email ro'yxatda bo'lsa, unga parolni tiklash havolasi yuborildi. Pochtangizni tekshiring.":
        "Если этот email зарегистрирован, мы отправили на него ссылку для сброса пароля. Проверьте почту.",
    "Havola eskirgan yoki noto'g'ri. Parolni tiklashni qaytadan so'rang.":
        "Ссылка устарела или неверна. Запросите сброс пароля ещё раз.",
    "Email noto'g'ri yozilgan.": "Email написан неверно.",
    "Ism va familiyangizni yozing.": "Напишите имя и фамилию.",
    "Bu email bilan hisob ochilgan. Kiring yoki parolni tiklang.":
        "С этим email уже есть аккаунт. Войдите или сбросьте пароль.",
    "Login 3-30 belgi: kichik lotin harflar, raqamlar va _ bo'lsin.":
        "Логин: 3-30 символов, строчные латинские буквы, цифры и _.",
    "Bu login band, boshqasini tanlang.": "Этот логин занят, выберите другой.",
    "Login yoki parol noto'g'ri.": "Неверный логин или пароль.",
    "Urinishlar juda ko'p. {n} soniyadan keyin qayta urinib ko'ring.":
        "Слишком много попыток. Попробуйте снова через {n} сек.",
    "Urinishlar juda ko'p. {n} daqiqadan keyin qayta urinib ko'ring.":
        "Слишком много попыток. Попробуйте снова через {n} мин.",
    "Parolni tiklash": "Сброс пароля",
    "Parol yangilandi. Endi yangi parol bilan kiring.": "Пароль обновлён. Теперь войдите с новым паролем.",
    "Kelajakdagi sanani tanlab bo'lmaydi.": "Нельзя выбрать дату в будущем.",
    "Bu guruh sizga tegishli emas.": "Эта группа вам не принадлежит.",
    "Bu o'quvchi sizga tegishli emas.": "Этот ученик вам не принадлежит.",
    "O'quvchi {id} bu guruhda yo'q.": "Ученика {id} нет в этой группе.",
    "AI hozir javob bermadi. Birozdan keyin qayta urinib ko'ring.":
        "ИИ сейчас не ответил. Попробуйте чуть позже.",
    "Oxirgi 7 kunda bu guruhda dars bo'lmagan. Avval davomat belgilang.":
        "За последние 7 дней в этой группе не было уроков. Сначала отметьте посещаемость.",
    "Hurmat bilan, ustoz {name}": "С уважением, преподаватель {name}",
    (
        "Assalomu alaykum, {name}!\n\n"
        "Ustozly hisobingiz uchun parolni tiklash so'raldi.\n"
        "Yangi parol qo'yish uchun havolani oching:\n{link}\n\n"
        "Havola 1 soat ishlaydi. Agar buni siz so'ramagan bo'lsangiz, xatga e'tibor bermang."
    ): (
        "Здравствуйте, {name}!\n\n"
        "Для вашего аккаунта «Ustozly» запросили сброс пароля.\n"
        "Откройте ссылку, чтобы задать новый пароль:\n{link}\n\n"
        "Ссылка действует 1 час. Если это были не вы, не обращайте внимания на письмо."
    ),
}


def is_russian():
    return (get_language() or "").startswith("ru")


def say(text, **values):
    if is_russian():
        text = RUSSIAN.get(text, text)
    return text.format(**values) if values else text


say_later = lazy(say, str)
