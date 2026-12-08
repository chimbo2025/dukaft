import { createFileRoute } from "@tanstack/react-router";
import { HomeScreen } from "@/features/home/HomeScreen";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "dukaLedger" },
      {
        name: "description",
        content: "Mauzo, matumizi na deni la duka lako, kila siku, hata bila intaneti.",
      },
    ],
  }),
  component: HomeScreen,
});
