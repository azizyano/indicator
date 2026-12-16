export const supportWallets = [
  {
    label: "EVM",
    network: "EVM-compatible networks",
    standard: "EIP-55 checksummed address",
    address: "0xb16b77C16773DEF8fA279A1228Eba9308eCD7841",
    note: "Confirm the exact network before sending.",
  },
  {
    label: "BTC",
    network: "Bitcoin mainnet",
    standard: "Native SegWit · Bech32",
    address: "bc1qkqulhntwlftr9se2j9csw6mzvd2kfcwvchyjw8",
    note: "Send Bitcoin only.",
  },
  {
    label: "SOL",
    network: "Solana",
    standard: "Base58 public address",
    address: "E8RGC3D8jJinH9H42vzzw7v7syMtGtj8WmnAzxT2oHBM",
    note: "Send SOL only.",
  },
] as const;
