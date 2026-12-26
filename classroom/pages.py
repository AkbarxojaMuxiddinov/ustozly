from django.views.generic import TemplateView


class DashboardPage(TemplateView):
    template_name = "classroom/dashboard.html"
