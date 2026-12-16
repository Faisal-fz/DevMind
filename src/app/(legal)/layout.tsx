import HomeFooter from "@/components/homepage/HomeFooter";
import HomeNav from "@/components/homepage/HomeNav";

export default function LegalLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <HomeNav />
      <main className="flex-1">{children}</main>
      <HomeFooter />
    </>
  );
}
