import { HeartHandshake, ShieldCheck } from "lucide-react";
import { CopyButton } from "@/components/common";
import { supportWallets } from "@/lib/support";

export const metadata = {
  title: "Support SwanClock research",
  description:
    "Optional contributions help cover SwanClock research and hosting.",
};

export default function SupportPage() {
  return (
    <article className="prose support-page">
      <div className="support-title">
        <HeartHandshake aria-hidden="true" />
        <div>
          <h1>Support SwanClock research</h1>
          <p>
            If this project helps your research, you can make a voluntary
            contribution toward hosting and continued open research.
          </p>
        </div>
      </div>

      <div className="support-notice">
        <ShieldCheck aria-hidden="true" />
        <div>
          <strong>
            Project support, sent directly to the provided wallets
          </strong>
          <p>
            These are personal project-support addresses, not a registered
            charity. Contributions are optional and do not provide investment
            advice, guaranteed results, paid access, or influence over research.
            No tax-deductible receipt is offered.
          </p>
        </div>
      </div>

      <h2>Choose the matching network</h2>
      <p>
        Crypto transfers are generally irreversible. Check the address and
        network in your wallet before confirming. A small test transfer can help
        confirm the destination.
      </p>
      <p>
        Address syntax has been checked. Wallet ownership has not been
        independently verified.
      </p>
      <div className="support-wallets">
        {supportWallets.map((wallet) => (
          <section className="panel support-wallet" key={wallet.network}>
            <div className="support-wallet-heading">
              <div>
                <h2>{wallet.network}</h2>
                <span>{wallet.standard}</span>
              </div>
              <span className="mode">Format checked</span>
            </div>
            <code>{wallet.address}</code>
            <div className="row">
              <small>{wallet.note}</small>
              <CopyButton value={wallet.address} label="Copy address" />
            </div>
          </section>
        ))}
      </div>
      <p className="support-thanks">
        Thank you for supporting transparent, independent research.
      </p>
    </article>
  );
}
