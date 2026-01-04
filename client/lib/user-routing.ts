import { storeService } from "./src/services/store";
import { authService } from "./src/services/auth/auth.service";

export type UserLoginType = "merchant" | "customer" | "admin";

export const getRedirectPath = async (
  userId?: string,
  loginType?: UserLoginType,
  storeContext?: string,
): Promise<string> => {
  if (!userId) {
    console.log("🔄 [ROUTING] No userId, redirecting to customer dashboard");
    return "/customer/dashboard";
  }

  try {
    console.log("🧭 [ROUTING] Determining redirect path for user:", userId, {
      loginType,
      storeContext,
    });

    // جلب بيانات المستخدم
    const userData = await authService.getUserData(userId);
    if (!userData) {
      console.log(
        "👤 [ROUTING] No user data found, defaulting to customer dashboard",
      );
      return "/customer/dashboard";
    }

    console.log("🎯 [ROUTING] User type:", userData.userType);

    // إذا كان المستخدم يتسجل من صفحة متجر معينة
    if (storeContext && loginType === "customer") {
      console.log("🏪 [ROUTING] Customer login from store:", storeContext);
      // إعادة توجيه العميل إلى متجره المرتبط
      return `/store/${storeContext}`;
    }

    switch (userData.userType) {
      case "merchant":
        console.log("🏪 [ROUTING] User is merchant, checking store status...");

        // جلب متاجر المستخدم
        const userStores = await storeService.getByOwner(userId);
        console.log(`📊 [ROUTING] User has ${userStores.length} stores`);

        if (userStores.length > 0) {
          const merchantStore = userStores[0];
          console.log("🏪 [ROUTING] Store status:", merchantStore.status);

          // إذا كان المتجر pending، توجيه إلى StoreBuilder لإكمال الإعدادات
          if (merchantStore.status === "pending") {
            console.log(
              "🔄 [ROUTING] Store needs setup, redirecting to store builder",
            );
            return "/merchant/store-builder";
          }

          // إذا كان المتجر active، توجيه إلى Dashboard
          if (merchantStore.status === "active") {
            console.log("✅ [ROUTING] Active store, redirecting to dashboard");
            return "/merchant/dashboard";
          }
        }

        // الافتراضي: توجيه إلى store builder لإنشاء متجر جديد
        console.log(
          "🔄 [ROUTING] No store found, redirecting to store builder",
        );
        return "/merchant/store-builder";

      case "customer":
        console.log("🛒 [ROUTING] Customer, redirecting to dashboard");
        // إذا تم تحديد متجر معين، أعد التوجيه إليه
        if (storeContext) {
          console.log("🏪 [ROUTING] Store context found, redirecting to:", storeContext);
          return `/store/${storeContext}`;
        }
        return "/customer/dashboard";

      case "admin":
        console.log("👑 [ROUTING] Admin, redirecting to admin dashboard");
        return "/admin/dashboard";

      default:
        console.log("❓ [ROUTING] Unknown user type, defaulting to customer");
        return "/customer/dashboard";
    }
  } catch (error) {
    console.error("❌ [ROUTING] Error determining redirect path:", error);
    // Fallback to customer dashboard
    return "/customer/dashboard";
  }
};

export const redirectUserAfterLogin = async (
  navigate: any,
  location: any,
  userId?: string,
  loginType?: UserLoginType,
): Promise<void> => {
  try {
    console.log("🔀 [ROUTING] Redirecting user with ID:", userId);
    console.log("📍 [ROUTING] Starting redirect process...");
    console.log("🔗 [ROUTING] Current location:", location.pathname);

    // محاولة استخراج سياق المتجر من URL (مثل /store/mydomain)
    let storeContext: string | undefined;
    const storeMatch = location.pathname.match(/\/store\/([a-zA-Z0-9-]+)/);
    if (storeMatch) {
      storeContext = storeMatch[1];
      console.log("🏪 [ROUTING] Detected store context:", storeContext);
    }

    // إذا جاء من صفحة معينة، حاول العودة إليها
    const from =
      location.state?.from?.pathname ||
      (await getRedirectPath(userId, loginType, storeContext));

    console.log("🚀 [ROUTING] Redirecting user after login:", {
      userId: userId,
      loginType,
      storeContext,
      redirectTo: from,
      hasFromState: !!location.state?.from?.pathname,
    });

    // حفظ حالة تسجيل الدخول للاستخدام في AuthContext
    sessionStorage.setItem("auth_just_logged_in", "true");
    sessionStorage.setItem("auth_redirect_path", from);
    if (loginType) {
      sessionStorage.setItem("auth_login_type", loginType);
    }
    if (storeContext) {
      sessionStorage.setItem("auth_store_context", storeContext);
    }

    // تأخير بسيط للتأكد من تحديث السياقات
    setTimeout(() => {
      navigate(from, { replace: true });
    }, 50);
  } catch (error) {
    console.error("❌ [ROUTING] Redirect failed:", error);
    // Fallback to customer dashboard
    navigate("/customer/dashboard", { replace: true });
  }
};

/**
 * دالة للحصول على معلومات الدخول الحفوظة (للاستخدام في السياق)
 */
export const getLoginContext = () => {
  return {
    justLoggedIn: sessionStorage.getItem("auth_just_logged_in") === "true",
    redirectPath: sessionStorage.getItem("auth_redirect_path"),
    loginType: sessionStorage.getItem("auth_login_type") as UserLoginType | null,
    storeContext: sessionStorage.getItem("auth_store_context"),
  };
};

/**
 * دالة لتنظيف معلومات الدخول بعد الاستخدام
 */
export const clearLoginContext = () => {
  sessionStorage.removeItem("auth_just_logged_in");
  sessionStorage.removeItem("auth_redirect_path");
  sessionStorage.removeItem("auth_login_type");
  sessionStorage.removeItem("auth_store_context");
};
