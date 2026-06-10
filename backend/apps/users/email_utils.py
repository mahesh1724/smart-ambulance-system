from django.conf import settings
from django.core.mail import send_mail


def send_staff_credentials_email(user, raw_password):
    if not user:
        print("EMAIL SKIPPED: user missing")
        return False

    if not user.email:
        print("EMAIL SKIPPED: user email missing")
        return False

    if not raw_password:
        print("EMAIL SKIPPED: raw password missing")
        return False

    subject = "Smart Ambulance System Login Credentials"

    full_name = (
        getattr(user, "full_name", "")
        or getattr(user, "employee_code", "")
        or "Staff"
    )

    employee_code = getattr(user, "employee_code", "") or "-"
    role = getattr(user, "role", "") or "staff"

    message = f"""
Hello {full_name},

Your Smart Ambulance System account has been created successfully.

Login Details:

Employee ID: {employee_code}
Password: {raw_password}
Role: {role}

Login URL:
{settings.FRONTEND_LOGIN_URL}

You can login using your Employee ID and password.

Please keep these credentials safe.

Regards,
Smart Ambulance System
"""

    print("EMAIL TRYING TO SEND")
    print("TO:", user.email)
    print("FROM:", settings.DEFAULT_FROM_EMAIL)
    print("EMAIL USER:", settings.EMAIL_HOST_USER)

    try:
        result = send_mail(
            subject,
            message,
            settings.DEFAULT_FROM_EMAIL,
            [user.email],
            fail_silently=False,
        )

        print("EMAIL SEND RESULT:", result)

        if result == 1:
            print("EMAIL SENT SUCCESSFULLY")
            return True

        print("EMAIL NOT SENT. RESULT WAS:", result)
        return False

    except Exception as e:
        print("EMAIL FAILED ERROR:", str(e))
        return False