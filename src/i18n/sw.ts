/**
 * All visible text, in Swahili. Components read text from here, never write
 * it inline, so a reviewer can check the wording in one file.
 *
 * Wording needs review by a local speaker before the pilot (task 12).
 */
import { formatTsh } from "@/domain/money";
import type { RecordError } from "@/domain/validation";
import type { AmountError } from "@/domain/money";
import type { BusinessDateError } from "@/domain/dates";
import type { ExpenseCategory, Method } from "@/domain/records";

export const sw = {
  appName: "dukaLedger",
  appDescription: "Daftari la duka: mauzo, matumizi na deni, hata bila intaneti.",
  appShortDescription: "Daftari la duka kwenye simu.",

  pages: {
    notFoundTitle: "Ukurasa haupatikani",
    notFoundBody: "Ukurasa unaoutafuta haupo au umehamishwa.",
    errorTitle: "Ukurasa haukufunguka",
    errorBody: "Kuna tatizo limetokea. Jaribu tena au rudi nyumbani.",
    retry: "Jaribu tena",
    notifications: "Taarifa",
  },

  common: {
    save: "Hifadhi",
    cancel: "Ghairi",
    back: "Rudi",
    close: "Funga",
    confirm: "Thibitisha",
    edit: "Badilisha",
    search: "Tafuta",
    all: "Zote",
    today: "Leo",
    yesterday: "Jana",
    date: "Tarehe",
    otherDate: "Tarehe nyingine",
    amount: "Kiasi (TSh)",
    description: "Maelezo",
    note: "Maelezo (si lazima)",
    descriptionRequired: "Andika maelezo.",
    optional: "si lazima",
    loading: "Inapakia…",
    saved: "Imehifadhiwa",
    nothingFound: "Hakuna kitu",
    seeAll: "Ona zote",
    from: "Kuanzia",
    to: "Hadi",
    yes: "Ndiyo",
    no: "Hapana",
  },

  nav: {
    home: "Nyumbani",
    records: "Kumbukumbu",
    add: "Ongeza",
    customers: "Wateja",
    reports: "Ripoti",
    settings: "Mipangilio",
  },

  methods: {
    cash: "Taslimu",
    mobile: "Pesa ya simu",
  } satisfies Record<Method, string>,

  recordTypes: {
    sale: "Mauzo",
    openingDebt: "Deni la zamani",
    repayment: "Malipo ya deni",
    expense: "Matumizi",
    withdrawal: "Matumizi ya nyumbani",
    transfer: "Kuhamisha pesa",
    dayClosing: "Kufunga siku",
  },

  expenseCategories: {
    running: "Gharama za duka",
    stock: "Kununua bidhaa",
  } satisfies Record<ExpenseCategory, string>,

  setup: {
    welcome: "Karibu dukaLedger",
    intro: "Daftari la duka lako kwenye simu. Linafanya kazi hata bila intaneti.",
    shopName: "Jina la duka",
    shopNamePlaceholder: "Duka la Mama Fatma",
    location: "Mahali",
    locationPlaceholder: "Mwanakwerekwe, Unguja",
    openingCash: "Pesa taslimu iliyopo kwenye droo sasa",
    openingCashHint: "Hesabu pesa iliyopo sasa. Tutaanzia hapa kuhesabu pesa ya droo.",
    start: "Anza",
    demo: "Jaribu kwa mfano",
    demoHint: "Ona programu ikiwa na kumbukumbu za mfano. Unaweza kuzifuta baadaye.",
    restore: "Rudisha kutoka nakala",
    nameRequired: "Andika jina la duka.",
    openingCashInvalid: "Andika pesa iliyopo kwa shilingi kamili. Kama hakuna, andika 0.",
    storageWarning:
      "Kumbukumbu zinahifadhiwa kwenye simu hii tu. Weka nakala mara kwa mara kutoka Mipangilio.",
  },

  demo: {
    banner: "Huu ni mfano. Kumbukumbu si za kweli.",
    clear: "Futa mfano, anza duka langu",
    clearConfirmTitle: "Futa kumbukumbu zote za mfano?",
    clearConfirmBody: "Utaanza upya na duka lako mwenyewe.",
  },

  home: {
    greeting: "Karibu",
    todaySales: "Mauzo ya leo",
    moneyIn: "Pesa iliyoingia",
    moneyOut: "Pesa iliyotoka",
    cashNow: "Pesa ya droo inayotarajiwa",
    debtsOwed: "Deni unalodai",
    debtors: (n: number) => (n === 1 ? "mteja 1" : `wateja ${n}`),
    noDebts: "Hakuna anayedaiwa",
    noDebtsHint: "Madeni yote yamelipwa",
    closeDay: "Funga siku",
    dayClosed: "Siku imefungwa",
    recent: "Kumbukumbu za karibuni",
    noRecords: "Bado hakuna kumbukumbu. Bonyeza + kuongeza mauzo ya kwanza.",
    creditToday: (amount: number) => `Mikopo leo ${formatTsh(amount)}`,
    backupReminder: (days: number) =>
      days < 0
        ? "Bado hujaweka nakala ya kumbukumbu."
        : `Nakala ya mwisho siku ${days} zilizopita.`,
    backupNow: "Weka nakala",
    yourShop: "Duka lako",
    drawer: (amount: number) => `Droo: ${formatTsh(amount)}`,
    timeLeft: "Muda uliobaki hadi saa 3 usiku",
    overview: "Muhtasari wa leo",
    openRecord: "Fungua",
    collect: "Dai",
    salesCount: (n: number) => (n === 1 ? "mauzo 1" : `mauzo ${n}`),
    creditCustomers: "Waliokopa leo",
  },

  add: {
    title: "Ongeza",
    subtitle: "Chagua unachotaka kuandika",
    sale: "Mauzo",
    saleHint: "Taslimu, simu au mkopo",
    repayment: "Malipo ya deni",
    repaymentHint: "Mteja amelipa deni",
    expense: "Matumizi",
    expenseHint: "Gharama au kununua bidhaa",
    household: "Nyumbani",
    householdHint: "Pesa au bidhaa kwa nyumbani",
    transfer: "Hamisha pesa",
    transferHint: "Kati ya taslimu na simu",
    correcting: "Unarekebisha kumbukumbu. Ya zamani itafutwa na hii itachukua nafasi yake.",
    closedDayWarning:
      "Siku hii imeshafungwa. Kumbukumbu hii haitabadilisha hesabu ya droo iliyofungwa.",
    savedAgain: "Ongeza nyingine",
  },

  sale: {
    title: "Mauzo",
    item: "Bidhaa",
    itemPlaceholder: "Mchele 2kg",
    total: "Bei jumla (TSh)",
    payment: "Malipo",
    payCash: "Taslimu",
    payMobile: "Simu",
    payCredit: "Mkopo",
    payPart: "Sehemu",
    paidCash: "Amelipa taslimu",
    paidMobile: "Amelipa kwa simu",
    unpaid: (amount: number) => `Deni: ${formatTsh(amount)}`,
    quickPick: "Mauzo ya mara kwa mara",
    itemRequired: "Andika bidhaa.",
  },

  repayment: {
    title: "Malipo ya deni",
    owes: (amount: number) => `Anadaiwa ${formatTsh(amount)}`,
    payAll: "Amelipa yote",
    noDebtors: "Hakuna mteja anayedaiwa.",
  },

  openingDebt: {
    title: "Deni la zamani",
    hint: "Deni lililoandikwa kwenye daftari kabla ya kutumia programu. Halihesabiwi kama mauzo.",
  },

  expense: {
    title: "Matumizi",
    category: "Aina",
    descriptionPlaceholder: "Umeme (LUKU)",
    stockPlaceholder: "Bidhaa kutoka Darajani",
    paidWith: "Imelipwa kwa",
  },

  household: {
    title: "Matumizi ya nyumbani",
    form: "Umechukua",
    money: "Pesa",
    goods: "Bidhaa",
    descriptionPlaceholder: "Chakula cha nyumbani",
    goodsPlaceholder: "Unga na sukari",
    goodsHint: "Andika thamani ya bidhaa kwa bei ya kuuza.",
  },

  transfer: {
    title: "Kuhamisha pesa",
    direction: "Kutoka wapi",
    cashToMobile: "Taslimu → Simu",
    mobileToCash: "Simu → Taslimu",
    hint: "Mfano: umeweka taslimu kwenye M-Pesa, au umetoa pesa ya simu kuwa taslimu.",
  },

  customers: {
    title: "Wateja",
    subtitle: "Wanaodaiwa na historia yao",
    searchPlaceholder: "Tafuta mteja…",
    add: "Mteja mpya",
    name: "Jina la mteja",
    namePlaceholder: "Bi Zainab",
    phone: "Namba ya simu",
    phonePlaceholder: "0777 123 456",
    nameRequired: "Andika jina la mteja.",
    phoneInvalid: "Namba ya simu si sahihi.",
    duplicateName: "Tayari kuna mteja mwenye jina hili.",
    choose: "Chagua mteja",
    chooseRequired: "Chagua mteja.",
    none: "Bado hakuna wateja.",
    owes: "Anadaiwa",
    clear: "Hana deni",
    balance: "Salio la deni",
    history: "Historia",
    recordRepayment: "Lipa deni",
    creditSale: "Mauzo ya mkopo",
    addOpeningDebt: "Deni la zamani",
    totalOwed: "Jumla ya madeni",
    listTitle: "Wateja wako",
    amountHeading: "Deni",
    pay: "Lipa",
    totalCredit: "Mikopo yote",
    totalRepaid: "Amelipa",
    entries: "Kumbukumbu",
    headline: "Madeni ya\nwateja wako",
    welcome: "Karibu",
    repaidToday: "Wamelipa leo",
    actions: "Ongeza",
    owesAmount: (amount: number) => `Anadaiwa ${formatTsh(amount)}`,
    edit: "Badilisha mteja",
    notFound: "Mteja hajapatikana.",
    credit: (amount: number) => `Ana salio la ziada ${formatTsh(amount)}`,
  },

  records: {
    title: "Kumbukumbu",
    subtitle: "Kumbukumbu zote za duka",
    searchPlaceholder: "Tafuta bidhaa au mteja…",
    showVoided: "Onyesha zilizofutwa",
    moreFilters: "Chuja kwa tarehe",
    filterTitle: "Chuja",
    clearFilters: "Futa vichujio",
    showResults: (n: number) => `Onyesha ${n}`,
    count: (n: number) => (n === 1 ? "Kumbukumbu 1" : `Kumbukumbu ${n}`),
    filters: {
      all: "Zote",
      sale: "Mauzo",
      debt: "Deni",
      expense: "Matumizi",
      household: "Nyumbani",
      other: "Nyingine",
    },
    voided: "Imefutwa",
    replaced: "Imerekebishwa",
    notFound: "Kumbukumbu haijapatikana.",
    detail: "Kumbukumbu",
    details: "Maelezo kamili",
    type: "Aina",
    time: "Saa",
    createdAt: "Iliandikwa",
    voidedAt: "Ilifutwa",
    reason: "Sababu",
    correct: "Rekebisha",
    correctHint: "Futa hii na uandike sahihi",
    void: "Futa kumbukumbu",
    voidTitle: "Futa kumbukumbu hii?",
    voidBody:
      "Itaonekana kwenye historia kama imefutwa, lakini haitahesabiwa tena. Haiwezi kurudishwa.",
    voidReason: "Sababu ya kufuta",
    voidReasonPlaceholder: "Nimekosea kiasi",
    voidReasonRequired: "Andika sababu.",
    correctionReason: "Imerekebishwa",
    replacedBy: "Imechukuliwa nafasi na",
    replaces: "Inarekebisha",
    paid: "Imelipwa",
    unpaid: "Deni",
  },

  closing: {
    title: "Kufunga siku",
    subtitle: "Linganisha pesa ya droo na hesabu",
    expected: "Pesa inayotarajiwa kwenye droo",
    expectedHint: "Pesa ya mwanzo, pamoja na taslimu iliyoingia, ukitoa taslimu iliyotoka.",
    counted: "Pesa uliyohesabu",
    difference: "Tofauti",
    exact: "Sawa kabisa",
    extra: (amount: number) => `Imezidi ${formatTsh(amount)}`,
    short: (amount: number) => `Imepungua ${formatTsh(amount)}`,
    save: "Funga siku",
    alreadyClosed: "Siku hii imeshafungwa.",
    reopen: "Futa ufungaji",
    reopenHint: "Kama umekosea kuhesabu, futa ufungaji kisha funga tena.",
    past: "Siku zilizofungwa",
    startedFrom: (amount: number) => `Ilianza na ${formatTsh(amount)}`,
    breakdown: "Mchanganuo wa taslimu",
    cashSales: "Mauzo ya taslimu",
    cashRepayments: "Malipo ya deni kwa taslimu",
    cashExpenses: "Matumizi kwa taslimu",
    cashHousehold: "Nyumbani kwa taslimu",
    transfersIn: "Kuhamishwa kuingia taslimu",
    transfersOut: "Kuhamishwa kutoka taslimu",
    start: "Pesa ya kuanzia",
  },

  reports: {
    title: "Ripoti",
    subtitle: "Mauzo na pesa ya duka",
    period: "Kipindi",
    week: "Siku 7",
    month: "Siku 30",
    sales: "Mauzo",
    creditGiven: "Mikopo iliyotolewa",
    repaid: "Madeni yaliyolipwa",
    moneyIn: "Pesa iliyoingia",
    moneyOut: "Pesa iliyotoka",
    runningExpenses: "Gharama za duka",
    stockPurchases: "Kununua bidhaa",
    household: "Matumizi ya nyumbani",
    cash: "Taslimu",
    mobile: "Simu",
    chart: "Mauzo na pesa iliyotoka kwa siku",
    topItems: "Bidhaa 5 zinazouzwa zaidi",
    breakdown: "Mchanganuo",
    noSales: "Bado hakuna mauzo.",
    profitNote:
      "Faida halisi haionyeshwi bado, kwa sababu bei ya kununua bidhaa haijaandikwa. Mauzo ukitoa matumizi si faida.",
  },

  settings: {
    title: "Mipangilio",
    shop: "Duka",
    theme: "Mwonekano",
    themeSystem: "Kama simu",
    themeLight: "Mwanga",
    themeDark: "Giza",
    backup: "Nakala ya kumbukumbu",
    backupHint:
      "Kumbukumbu ziko kwenye simu hii tu. Ukipoteza simu au ukifuta data ya kivinjari, zitapotea. Weka nakala mara kwa mara na uihifadhi mahali salama, mfano WhatsApp kwako mwenyewe au Google Drive.",
    exportFile: "Pakua nakala",
    share: "Tuma nakala",
    lastBackup: (when: string) => `Nakala ya mwisho: ${when}`,
    neverBackedUp: "Bado hujaweka nakala.",
    restore: "Rudisha kutoka nakala",
    restoreHint: "Rudisha kumbukumbu kwenye simu hii au simu mpya.",
    restoreTitle: "Rudisha nakala hii?",
    restoreBody: "Kumbukumbu zote zilizopo kwenye simu hii zitabadilishwa na za nakala hii.",
    restoreSummary: (shop: string, records: number, customers: number, exportedAt: string) =>
      `${shop}: kumbukumbu ${records}, wateja ${customers}. Nakala ya ${exportedAt}.`,
    restored: "Nakala imerudishwa",
    badFile: "Faili hili si nakala ya dukaLedger, au limeharibika.",
    storage: "Hifadhi ya simu",
    persisted: "Simu imekubali kuhifadhi kumbukumbu kwa kudumu.",
    notPersisted: "Kivinjari kinaweza kufuta kumbukumbu kama nafasi ikijaa. Weka nakala.",
    about: "Kuhusu",
    version: "Toleo la majaribio",
    since: "Tangu",
    closedDays: "Siku zilizofungwa",
  },

  errors: {
    saveFailed: "Imeshindikana kuhifadhi. Jaribu tena.",
    loadFailed: "Imeshindikana kufungua kumbukumbu za simu hii.",
    storageUnavailable:
      "Simu hii hairuhusu kuhifadhi kumbukumbu. Kama uko kwenye hali ya faragha (private), fungua kawaida.",
  },
} as const;

export const amountErrorText: Record<AmountError, string> = {
  required: "Andika kiasi.",
  invalid: "Andika kiasi kwa shilingi kamili, mfano 6400.",
  zero: "Kiasi lazima kiwe zaidi ya sifuri.",
  too_large: `Kiasi ni kikubwa mno. Kiwango cha juu ni ${formatTsh(100_000_000)}.`,
};

export const dateErrorText: Record<BusinessDateError, string> = {
  required: "Chagua tarehe.",
  invalid: "Chagua tarehe sahihi.",
  future: "Tarehe haiwezi kuwa ya baadaye.",
};

export const recordErrorText: Record<RecordError, string> = {
  date_required: dateErrorText.required,
  date_invalid: dateErrorText.invalid,
  date_future: dateErrorText.future,
  duplicate_id: "Kumbukumbu hii imeshahifadhiwa.",
  amount_invalid: "Kiasi si sahihi.",
  description_required: "Andika maelezo.",
  overpaid: "Amelipa zaidi ya bei jumla.",
  credit_needs_customer: "Mauzo ya mkopo yanahitaji jina la mteja.",
  unknown_customer: "Mteja hajapatikana.",
  exceeds_balance: "Malipo ni zaidi ya deni analodaiwa.",
  same_account: "Chagua kutoka na kwenda sehemu tofauti.",
  already_closed: "Siku hii imeshafungwa.",
  bad_replacement: "Kumbukumbu ya kurekebisha haijapatikana.",
};

const months = ["Jan", "Feb", "Mac", "Apr", "Mei", "Jun", "Jul", "Ago", "Sep", "Okt", "Nov", "Des"];
const weekdays = ["Jpi", "Jtt", "Jnn", "Jtn", "Alh", "Iju", "Jmo"];

/** `2026-12-07` → `7 Des 2026`. */
export function formatDate(isoDate: string): string {
  const [y, m, d] = isoDate.split("-").map(Number) as [number, number, number];
  return `${d} ${months[m - 1]} ${y}`;
}

/** Short weekday for chart labels, Sunday first as in JavaScript. */
export function weekdayLabel(isoDate: string): string {
  return weekdays[new Date(`${isoDate}T00:00:00Z`).getUTCDay()]!;
}

/** `Leo`, `Jana` or the date. */
export function relativeDate(isoDate: string, today: string, yesterday: string): string {
  if (isoDate === today) return sw.common.today;
  if (isoDate === yesterday) return sw.common.yesterday;
  return formatDate(isoDate);
}

/** Time of day from an ISO timestamp, in shop time. */
export function formatTime(iso: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Dar_es_Salaam",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

export function recordLabel(r: { type: string; category?: string }): string {
  if (r.type === "expense" && r.category === "stock") return sw.expenseCategories.stock;
  return sw.recordTypes[r.type as keyof typeof sw.recordTypes];
}
