import Link from "next/link";
import { useTranslations } from "next-intl";

export default function NotFound() {
  const t = useTranslations("notFound");
  return (
    <div className="panel p-6">
      <h1 className="text-lg font-semibold">{t("title")}</h1>
      <p className="mt-1 text-sm text-soft">
        {t("text")}{" "}
        <Link href="/apps" className="underline">
          {t("back")}
        </Link>
      </p>
    </div>
  );
}
