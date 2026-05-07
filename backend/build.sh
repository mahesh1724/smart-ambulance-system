#!/usr/bin/env bash
set -o errexit

pip install -r requirements.txt

python manage.py collectstatic --no-input
python manage.py migrate

python manage.py shell -c "
import os
from django.contrib.auth import get_user_model

User = get_user_model()

username = os.environ.get('DJANGO_SUPERUSER_USERNAME', 'admin')
email = os.environ.get('DJANGO_SUPERUSER_EMAIL', 'admin@example.com')
password = os.environ.get('DJANGO_SUPERUSER_PASSWORD')
full_name = os.environ.get('DJANGO_SUPERUSER_FULL_NAME', 'System Administrator')

if password:
    user, created = User.objects.get_or_create(
        username=username,
        defaults={
            'email': email,
            'full_name': full_name,
            'role': 'admin',
            'is_staff': True,
            'is_superuser': True,
            'is_active': True,
        }
    )

    if created:
        user.set_password(password)
        user.save()
        print('Production superuser created successfully.')
    else:
        user.email = email
        user.full_name = full_name
        user.role = 'admin'
        user.is_staff = True
        user.is_superuser = True
        user.is_active = True
        user.set_password(password)
        user.save()
        print('Production superuser updated successfully.')
else:
    print('DJANGO_SUPERUSER_PASSWORD not set. Skipping superuser creation.')
"