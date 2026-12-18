import type { NextApiRequest, NextApiResponse } from "next";

export default function handler(
  _req: NextApiRequest,
  res: NextApiResponse<{ status: string; service: string }>
) {
  res.status(200).json({ status: "ok", service: "sia-web" });
}
