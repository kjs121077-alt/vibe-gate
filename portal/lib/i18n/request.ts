import { cookies } from "next/headers";
import { getRequestConfig } from "next-intl/server";
import { chooseLocale, LOCALE_COOKIE } from "./locale";

export default getRequestConfig(async () => {
  const locale = chooseLocale((await cookies()).get(LOCALE_COOKIE)?.value);
  return {
    locale,
    messages: (await import(`../../messages/${locale}.json`)).default,
    // Times always name their zone, so the two languages cannot be misread for each other.
    timeZone: locale === "ko" ? "Asia/Seoul" : "UTC",
  };
});
