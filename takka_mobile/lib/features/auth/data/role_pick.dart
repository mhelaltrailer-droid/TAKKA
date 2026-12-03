import 'app_role.dart';

/// The three cards on «هتستخدم تكّة إزاي؟».
enum RolePick { customer, kitchen, courier }

extension RolePickX on RolePick {
  String get title {
    switch (this) {
      case RolePick.customer:
        return 'عميل';
      case RolePick.kitchen:
        return 'مطبخ';
      case RolePick.courier:
        return 'مندوب سِكّة';
    }
  }

  String get subtitle {
    switch (this) {
      case RolePick.customer:
        return 'اطلب أكل بيتي من مطابخ قريبة منك.';
      case RolePick.kitchen:
        return 'اعرض أكلك وأدِر منيو مطبخك واستقبل الطلبات.';
      case RolePick.courier:
        return 'وصّل الطلبات واكسب مع سِكّة.';
    }
  }

  /// Role saved for the account. A courier signs up as a customer first.
  AppRole get appRole =>
      this == RolePick.kitchen ? AppRole.kitchenOwner : AppRole.customer;
}

const rolePickerTitle = 'هتستخدم تكّة إزاي؟';
const rolePickerFootnote = 'تقدر تغيّر اختيارك في أي وقت';
const courierComingSoonTitle = 'سِكّة جاية قريب 🛵';
const courierComingSoonBody =
    'سيب اسمك ورقمك وهنبلّغك أول ما نفتح تسجيل المناديب';
const courierInterestSuccess =
    'تمام! سجّلنا رقمك وهنبلّغك أول ما نفتح تسجيل المناديب 🛵';
