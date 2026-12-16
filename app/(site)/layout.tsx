import { Nav, Footer } from "@/components/nav";
import { env } from "@/lib/security/env";
export default function Site({ children }: { children: React.ReactNode }) {
  return (
    <>
      <a className="skip" href="#main">
        Skip to content
      </a>
      <Nav />
      <main className="shell" id="main">
        {children}
      </main>
      <Footer telegram={env().TELEGRAM_NAME} />
    </>
  );
}
