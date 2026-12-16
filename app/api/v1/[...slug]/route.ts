import { api, options } from "@/lib/api";
export async function GET(
  request: Request,
  { params }: { params: Promise<{ slug: string[] }> },
) {
  return api(request, (await params).slug.join("/"));
}
export const OPTIONS = options;
