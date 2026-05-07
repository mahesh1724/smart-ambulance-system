import json
import urllib.parse
import urllib.request
import urllib.error

from django.conf import settings


def normalize_indian_phone(phone):
    phone = str(phone or "").strip().replace(" ", "").replace("-", "")

    if phone.startswith("+91"):
        phone = phone[3:]

    if phone.startswith("91") and len(phone) == 12:
        phone = phone[2:]

    return phone


def send_sms_otp(phone, otp):
    """
    Sends OTP using Fast2SMS.

    Required in settings.py:
    FAST2SMS_API_KEY = "your_api_key"
    SMS_OTP_MODE = "fast2sms"
    """

    mode = getattr(settings, "SMS_OTP_MODE", "fast2sms")
    phone = normalize_indian_phone(phone)
    otp = str(otp or "").strip()

    if mode == "console":
        print("\n" + "=" * 60)
        print("SMART AMBULANCE SYSTEM - DEVELOPMENT OTP")
        print(f"Phone: {phone}")
        print(f"OTP: {otp}")
        print("=" * 60 + "\n")

        return {
            "success": True,
            "message": "OTP printed in Django terminal.",
        }

    if not phone.isdigit() or len(phone) != 10:
        return {
            "success": False,
            "message": "Invalid Indian mobile number. Use 10 digit number only.",
        }

    if not otp.isdigit():
        return {
            "success": False,
            "message": "OTP must contain only numbers.",
        }

    api_key = getattr(settings, "FAST2SMS_API_KEY", "").strip()

    if not api_key or api_key == "your_fast2sms_api_key_here":
        return {
            "success": False,
            "message": "Fast2SMS API key is missing or not configured.",
        }

    url = "https://www.fast2sms.com/dev/bulkV2"

    params = {
        "authorization": api_key,
        "route": "otp",
        "variables_values": otp,
        "numbers": phone,
        "flash": "0",
    }

    request_url = f"{url}?{urllib.parse.urlencode(params)}"

    try:
        request = urllib.request.Request(
            request_url,
            method="GET",
            headers={
                "accept": "application/json",
                "cache-control": "no-cache",
                "user-agent": "SmartAmbulanceSystem/1.0",
            },
        )

        with urllib.request.urlopen(request, timeout=20) as response:
            response_body = response.read().decode("utf-8")

        try:
            response_data = json.loads(response_body)
        except Exception:
            response_data = {"raw_response": response_body}

        if response_data.get("return") is True:
            return {
                "success": True,
                "message": "OTP SMS sent successfully.",
                "provider_response": response_data,
            }

        return {
            "success": False,
            "message": response_data.get("message") or str(response_data),
            "provider_response": response_data,
        }

    except urllib.error.HTTPError as error:
        try:
            error_body = error.read().decode("utf-8")
        except Exception:
            error_body = ""

        try:
            error_data = json.loads(error_body) if error_body else {}
        except Exception:
            error_data = {"raw_response": error_body}

        return {
            "success": False,
            "message": (
                error_data.get("message")
                or error_data.get("error")
                or f"Fast2SMS HTTP Error {error.code}: {error.reason}"
            ),
            "status_code": error.code,
            "provider_response": error_data,
        }

    except Exception as error:
        return {
            "success": False,
            "message": str(error),
        }