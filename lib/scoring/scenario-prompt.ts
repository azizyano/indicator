import { labels } from "./model";

// Fixed, editable factor-point assumptions. No price-to-risk conversion.
const examples = [
  {
    match:
      /^(?:bitcoin|btc) (?:(?:drops?|dropping|falls?|falling|declines?|crashes?)(?: by)? |down |-)20 ?(?:%|percent)$/,
    event: "Bitcoin falls 20%",
    deltas: [15, 10, 5, 0, 0, 10],
  },
  {
    match:
      /^(?:crude )?oil (?:reaches|reaching|hits|rises to|at) (?:\$ ?150|150 (?:usd|dollars))(?: (?:a|per) barrel)?$/,
    event: "Oil reaches $150",
    deltas: [15, 10, 0, 0, 0, 5],
  },
  {
    match:
      /^(?:the )?(?:fed|federal reserve) (?:unexpectedly )?(?:raises?|raising|hikes?|hiking) (?:interest )?rates(?: unexpectedly)?$/,
    event: "The Fed raises rates",
    deltas: [10, 5, 5, 0, 0, 20],
  },
  {
    match:
      /^(?:there is )?(?:a )?(?:major )?quantum(?: computing)? breakthrough(?: (?:occurs|happens))?$/,
    event: "A quantum breakthrough",
    deltas: [0, 15, 0, 10, 0, 0],
  },
];

export function parseScenarioPrompt(
  text: string,
): { deltas: number[]; explanation: string } | null {
  if (text.length > 320) return null;
  const input = text
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replaceAll("−", "-")
    .replace(/^(?:what happens if|what if|if|simulate) /, "")
    .replace(/[?.]$/, "")
    .trim();
  const example = examples.find(({ match }) => match.test(input));
  if (example) {
    return {
      deltas: [...example.deltas],
      explanation:
        example.event +
        ". These editable shifts are illustrative assumptions. No historical response was estimated.",
    };
  }

  // Match all clauses so an unknown or repeated factor cannot silently disappear.
  const changes = new Map<number, number>();
  for (const clause of input.split(/,| and /)) {
    const edit =
      /^([a-z -]+?)\s*([+-])\s*(\d{1,3})(?: (?:points?|pts?))?$/.exec(
        clause.trim(),
      );
    if (!edit) return null;
    const factor = labels.findIndex((label) => label.toLowerCase() === edit[1]);
    const amount = Number(edit[2] + edit[3]);
    if (factor < 0 || changes.has(factor) || Math.abs(amount) > 100)
      return null;
    changes.set(factor, amount);
  }
  return {
    deltas: labels.map((_, i) => changes.get(i) ?? 0),
    explanation:
      "Your signed changes are in factor points. Other factors stay fixed.",
  };
}
