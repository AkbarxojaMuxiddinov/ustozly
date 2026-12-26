from django.core.management import call_command

from config.wsgi import application as app

call_command("migrate", interactive=False, verbosity=0)
