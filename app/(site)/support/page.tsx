import { HeartHandshake } from "lucide-react";
import { CopyButton } from "@/components/common";
import { supportWallets } from "@/lib/support";

export const metadata = {
  title: "Donate to SwanClock",
  description:
    "Make a voluntary donation to support SwanClock research and hosting with Bitcoin, an EVM wallet or Solana.",
};

export default function SupportPage() {
  return (
    <article className="prose support-page">
      <div className="support-title">
        <HeartHandshake aria-hidden="true" />
        <div>
          <h1>Donate to SwanClock</h1>
          <p>
            If SwanClock helped you make a profitable trade, consider a small
            donation. Your support helps cover hosting and research so the
            indicator can stay free for everyone.
          </p>
        </div>
      </div>

      <p className="support-notice">
        Donations are optional and go directly to the project owner. SwanClock
        is not a registered charity and does not issue tax receipts. The
        indicator is experimental and cannot guarantee profits.
      </p>

      <h2>Choose your network</h2>
      <p>
        Check the network and address in your wallet before sending. Crypto
        transfers are generally irreversible. Wallet ownership has not been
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
              <CopyButton
                value={wallet.address}
                label={`Copy ${wallet.label} address`}
              />
            </div>
          </section>
        ))}
      </div>
      <p>Thank you for helping keep SwanClock free.</p>
    </article>
  );
}
