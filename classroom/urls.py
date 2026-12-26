from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import DashboardView, GroupViewSet, LessonViewSet, PaymentViewSet, StudentViewSet

router = DefaultRouter()
router.register("groups", GroupViewSet, basename="group")
router.register("students", StudentViewSet, basename="student")
router.register("lessons", LessonViewSet, basename="lesson")
router.register("payments", PaymentViewSet, basename="payment")

urlpatterns = [
    path("dashboard/", DashboardView.as_view(), name="dashboard"),
    path("", include(router.urls)),
]
