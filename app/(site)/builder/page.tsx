import { Builder } from "@/components/builder";
import { origin } from "@/lib/security/env";
export const metadata = { title: "Widget builder" };
export default function Page() {
  return (
    <>
      <div className="heading">
        <h1>Widget builder</h1>
      </div>
      <Builder base={origin()} />
    </>
  );
}
