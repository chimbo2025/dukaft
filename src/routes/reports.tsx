import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useLedger } from "@/store/ledger";
import { formatTsh } from "@/data/entries";

export const Route = createFileRoute("/reports")({
  head: () => ({
    meta: [
      { title: "Reports — dukaLedger" },
      { name: "description", content: "Weekly and monthly sales vs expenses, plus your top selling items." },
      { property: "og:title", content: "Reports — dukaLedger" },
      { property: "og:description", content: "See how your duka performed this week or month." },
    ],
  }),
  component: Reports;
});

function Reports() {
  return null;
}
