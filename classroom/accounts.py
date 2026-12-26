import logging
import math
import re
from smtplib import SMTPException

from django.conf import settings
from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.contrib.auth.tokens import default_token_generator
from django.core.exceptions import ValidationError as DjangoValidationError
from django.core.mail import send_mail
from django.utils.encoding import force_bytes, force_str
from django.utils.http import urlsafe_base64_decode, urlsafe_base64_encode
from rest_framework import permissions, serializers, status
from rest_framework.exceptions import Throttled
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.views import TokenObtainPairView

from .demo import DEMO_PREFIX, create_demo_teacher
from .texts import say, say_later

User = get_user_model()
logger = logging.getLogger(__name__)

USERNAME_PATTERN = re.compile(r"^[a-z0-9_]{3,30}$")

PASSWORD_MESSAGES = {
    "password_too_short": "Parol kamida 8 ta belgidan iborat bo'lsin.",
    "password_too_common": "Bu parol juda keng tarqalgan, boshqasini tanlang.",
    "password_entirely_numeric": "Parol faqat raqamlardan iborat bo'lmasin.",
    "password_too_similar": "Parol login, ism yoki emailga juda o'xshash.",
}

RESET_SENT = "Agar bu email ro'yxatda bo'lsa, unga parolni tiklash havolasi yuborildi. Pochtangizni tekshiring."
RESET_EMAIL = (
    "Assalomu alaykum, {name}!\n\n"
    "Ustozly hisobingiz uchun parolni tiklash so'raldi.\n"
    "Yangi parol qo'yish uchun havolani oching:\n{link}\n\n"
    "Havola 1 soat ishlaydi. Agar buni siz so'ramagan bo'lsangiz, xatga e'tibor bermang."
)
BAD_LINK = "Havola eskirgan yoki noto'g'ri. Parolni tiklashni qaytadan so'rang."


def check_password(password, user):
    try:
        validate_password(password, user)
    except DjangoValidationError as error:
        raise serializers.ValidationError(
            {"password": [say(PASSWORD_MESSAGES.get(item.code, item.messages[0])) for item in error.error_list]}
        )


class RegisterSerializer(serializers.Serializer):
    full_name = serializers.CharField(max_length=150)
    email = serializers.EmailField(error_messages={"invalid": say_later("Email noto'g'ri yozilgan.")})
    username = serializers.CharField(max_length=30)
    password = serializers.CharField(write_only=True, trim_whitespace=False)

    def validate_full_name(self, value):
        value = " ".join(value.split())
        if len(value) < 2:
            raise serializers.ValidationError(say("Ism va familiyangizni yozing."))
        return value

    def validate_email(self, value):
        value = value.strip().lower()
        if User.objects.filter(email__iexact=value).exists():
            raise serializers.ValidationError(say("Bu email bilan hisob ochilgan. Kiring yoki parolni tiklang."))
        return value

    def validate_username(self, value):
        value = value.strip().lower()
        if not USERNAME_PATTERN.match(value):
            raise serializers.ValidationError(say("Login 3-30 belgi: kichik lotin harflar, raqamlar va _ bo'lsin."))
        if value.startswith(DEMO_PREFIX) or User.objects.filter(username__iexact=value).exists():
            raise serializers.ValidationError(say("Bu login band, boshqasini tanlang."))
        return value

    def validate(self, attrs):
        user = User(username=attrs["username"], email=attrs["email"], first_name=attrs["full_name"])
        check_password(attrs["password"], user)
        return attrs

    def create(self, validated_data):
        return User.objects.create_user(
            username=validated_data["username"],
            email=validated_data["email"],
            password=validated_data["password"],
            first_name=validated_data["full_name"],
        )


class LoginSerializer(TokenObtainPairSerializer):
    default_error_messages = {"no_active_account": say_later("Login yoki parol noto'g'ri.")}

    def validate(self, attrs):
        login = attrs[self.username_field].strip().lower()
        if "@" in login:
            user = User.objects.filter(email__iexact=login).first()
            login = user.username if user else login
        attrs[self.username_field] = login
        return super().validate(attrs)


class PasswordResetSerializer(serializers.Serializer):
    email = serializers.EmailField(error_messages={"invalid": say_later("Email noto'g'ri yozilgan.")})


class PasswordResetConfirmSerializer(serializers.Serializer):
    uid = serializers.CharField()
    token = serializers.CharField()
    password = serializers.CharField(write_only=True, trim_whitespace=False)

    def validate(self, attrs):
        try:
            user = User.objects.get(pk=force_str(urlsafe_base64_decode(attrs["uid"])), is_active=True)
        except (User.DoesNotExist, ValueError, TypeError, OverflowError):
            raise serializers.ValidationError({"detail": say(BAD_LINK)})

        if not default_token_generator.check_token(user, attrs["token"]):
            raise serializers.ValidationError({"detail": say(BAD_LINK)})

        check_password(attrs["password"], user)
        attrs["user"] = user
        return attrs


class LimitedMixin:
    permission_classes = [permissions.AllowAny]
    throttle_classes = [ScopedRateThrottle]

    def throttled(self, request, wait):
        seconds = math.ceil(wait or 60)
        if seconds < 120:
            message = say("Urinishlar juda ko'p. {n} soniyadan keyin qayta urinib ko'ring.", n=seconds)
        else:
            minutes = math.ceil(seconds / 60)
            message = say("Urinishlar juda ko'p. {n} daqiqadan keyin qayta urinib ko'ring.", n=minutes)
        raise Throttled(detail=message)


class RegisterView(LimitedMixin, APIView):
    throttle_scope = "register"

    def post(self, request):
        serializer = RegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        return Response({"username": user.username}, status=status.HTTP_201_CREATED)


class LoginView(LimitedMixin, TokenObtainPairView):
    serializer_class = LoginSerializer
    throttle_scope = "login"


class MeView(APIView):
    def get(self, request):
        user = request.user
        return Response({
            "username": user.username,
            "full_name": user.first_name,
            "email": user.email,
            "is_demo": user.username.startswith(DEMO_PREFIX),
        })


class DemoView(LimitedMixin, APIView):
    throttle_scope = "demo"

    def post(self, request):
        teacher = create_demo_teacher("Demo")
        refresh = RefreshToken.for_user(teacher)
        return Response({"access": str(refresh.access_token), "refresh": str(refresh)}, status=status.HTTP_201_CREATED)


class PasswordResetView(LimitedMixin, APIView):
    throttle_scope = "password_reset"

    def post(self, request):
        serializer = PasswordResetSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = User.objects.filter(email__iexact=serializer.validated_data["email"], is_active=True).first()

        if user:
            uid = urlsafe_base64_encode(force_bytes(user.pk))
            token = default_token_generator.make_token(user)
            site = settings.SITE_URL or request.build_absolute_uri("/").rstrip("/")
            link = f"{site}/#/parol/{uid}/{token}"
            message = say(RESET_EMAIL, name=user.first_name or user.username, link=link)
            try:
                send_mail(say("Parolni tiklash"), message, None, [user.email])
            except (SMTPException, OSError):
                logger.exception("Password reset email failed for user %s", user.pk)

        return Response({"detail": say(RESET_SENT)})


class PasswordResetConfirmView(LimitedMixin, APIView):
    throttle_scope = "password_reset_confirm"

    def post(self, request):
        serializer = PasswordResetConfirmSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.validated_data["user"]
        user.set_password(serializer.validated_data["password"])
        user.save(update_fields=["password"])
        return Response({"detail": say("Parol yangilandi. Endi yangi parol bilan kiring.")})
