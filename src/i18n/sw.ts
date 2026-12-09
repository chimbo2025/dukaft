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
    drawerCash: "Pesa ya droo",
    overview: "Muhtasari wa leo",
    salesCount: (n: number) => (n === 1 ? "mauzo 1" : `mauzo ${n}`),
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
    repaidToday: "Wamelipa leo",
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
    amount: "Kiasi",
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
    profit: "Faida (makadirio)",
    profitSales: (margin: number) => `Mauzo × ${margin}%`,
    profitRunning: "Ukitoa gharama za duka",
    profitHow:
      "Ni makadirio: mauzo mara asilimia ya faida yako, ukitoa gharama za duka. Kununua bidhaa hakutolewi, kwa sababu asilimia tayari inahesabu bei ya kununua.",
    profitNoMargin:
      "Weka asilimia ya faida yako kwenye Mipangilio, uone makadirio ya faida. Mauzo ukitoa matumizi si faida.",
    profitSetMargin: "Weka asilimia",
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
    margin: "Asilimia ya faida (si lazima)",
    marginHint:
      "Kati ya kila shilingi 100 za mauzo, faida ni shilingi ngapi? Mfano: ukinunua kwa 800 na kuuza kwa 1,000, andika 20. Inatumika kukadiria faida kwenye Ripoti.",
    marginInvalid: "Andika namba kamili kati ya 1 na 90, au acha tupu.",
  },

  /** An optional PIN on a shared phone (docs/02-mobile-pilot.md). */
  lock: {
    title: "Weka PIN kufungua",
    keypad: "Vitufe vya PIN",
    digit: (n: number) => `Tarakimu ${n}`,
    entered: (n: number, of: number) => `Tarakimu ${n} kati ya ${of}`,
    erase: "Futa tarakimu",
    wrong: "PIN si sahihi. Jaribu tena.",
    wait: (seconds: number) => `Umekosea mara nyingi. Subiri sekunde ${seconds}.`,
    forgot: "Nimesahau PIN",
    recoveryTitle: "Fungua kwa namba ya dharura",
    recoveryHint:
      "Andika namba ya tarakimu 8 uliyopewa ulipoweka PIN. PIN itaondolewa, na unaweza kuweka mpya kwenye Mipangilio.",
    recoveryCode: "Namba ya dharura",
    recoveryWrong: "Namba hii si sahihi.",
    open: "Fungua",
    noCode:
      "Huna namba ya dharura? Futa data ya programu kwenye kivinjari, kisha rudisha nakala ya kumbukumbu au unganisha simu na duka lako tena. Kumbukumbu ambazo hazikuwa kwenye nakala au mtandaoni zitapotea.",
    backToPin: "Rudi kwenye PIN",
    removed: "PIN imeondolewa",
    // Settings
    section: "PIN ya simu",
    offHint:
      "Simu ikitumiwa na watu wengine, weka PIN ya tarakimu 4. Programu itaiuliza ikifunguliwa, na ukirudi baada ya dakika 5.",
    onHint: "PIN imewekwa. Programu inaiuliza ikifunguliwa, na ukirudi baada ya dakika 5.",
    notSecret:
      "PIN inazuia watu wasiifungue programu kwa bahati. Haifichi kumbukumbu kwa mtu mwenye ujuzi wa simu.",
    set: "Weka PIN",
    change: "Badilisha PIN",
    remove: "Ondoa PIN",
    lockNow: "Funga sasa",
    current: "PIN ya sasa",
    newPin: "PIN mpya (tarakimu 4)",
    repeat: "Andika PIN mpya tena",
    shape: "PIN ni tarakimu 4.",
    mismatch: "PIN mbili hazifanani.",
    changed: "PIN imebadilishwa",
    codeTitle: "Andika namba hii ya dharura",
    codeBody:
      "Ukisahau PIN, namba hii itafungua programu. Iandike kwenye karatasi na uiweke mbali na simu. Haitaonyeshwa tena.",
    codeDone: "Nimeiandika",
  },

  /** Linking a phone to a shop on the server (docs/04-sync.md). */
  sync: {
    title: "Unganisha na mtandao",
    hint: "Ingia kwa barua pepe na nenosiri la dukaLedger Mtandaoni. Kumbukumbu za simu hii zitatumwa kwenye duka, na za simu nyingine na kompyuta zitakuja hapa.",
    setupLink: "Tayari una duka mtandaoni? Ingia",
    setupHint: "Simu hii itapakua duka, wateja na kumbukumbu zote kutoka mtandaoni.",
    signIn: "Ingia na unganisha",
    chooseShop: "Chagua duka la kuunganisha",
    linkShop: (name: string) => `Unganisha na ${name}`,
    linked: "Imeunganishwa",
    linkedAs: (name: string, role: string) => `${name} · ${role}`,
    lastSync: (when: string) => `Imetumwa mara ya mwisho: ${when}`,
    neverSynced: "Bado haijatuma.",
    syncing: "Inatuma na kupokea…",
    waiting: (n: number) =>
      n === 1 ? "Kumbukumbu 1 inasubiri kutumwa" : `Kumbukumbu ${n} zinasubiri kutumwa`,
    allSent: "Kila kitu kimetumwa.",
    syncNow: "Tuma sasa",
    synced: "Imetumwa",
    rejectedTitle: "Hazikukubaliwa na seva",
    rejectedHint: "Zimebaki kwenye simu hii. Zitajaribiwa tena kila mara.",
    unlink: "Acha kuunganisha",
    unlinkTitle: "Acha kuunganisha simu hii?",
    unlinkBody: "Kumbukumbu zote zitabaki kwenye simu hii. Zile ambazo hazijatumwa hazitatumwa.",
    suspended: "Duka limesimamishwa. Mabadiliko ya simu hii yanasubiri hadi duka lifunguliwe.",
    employeeNote: "Kama mfanyakazi, huwezi kufuta wala kusahihisha kumbukumbu kwenye simu hii.",
    noSyncFeature:
      "Kifurushi cha duka hakijumuishi kutuma kumbukumbu kutoka simu. Simu hii inapokea tu; kumbukumbu zake zinabaki hapa na zitatumwa kifurushi kikibadilishwa.",
    roles: { owner: "Mmiliki", manager: "Meneja", employee: "Mfanyakazi" },
    kinds: { record: "Kumbukumbu", customer: "Mteja", product: "Bidhaa", shop: "Duka" },
    errors: {
      offline: "Hakuna intaneti. Kumbukumbu zitatumwa intaneti ikirudi.",
      unauthorized: "Muda wa kuingia umekwisha. Acha kuunganisha, kisha ingia tena.",
      demo_shop: "Duka la mfano haliwezi kuunganishwa. Futa mfano kwanza, kisha anza duka lako.",
      no_shops: "Akaunti hii haina duka. Fungua duka kwenye dukaLedger Mtandaoni kwanza.",
      duplicate_id: "Kumbukumbu hii ni ya duka jingine.",
      unknown_customer: "Mteja wa kumbukumbu hii hajafika kwenye seva.",
      already_closed: "Siku hii tayari imefungwa kwenye simu nyingine.",
      server_error: "Seva ina tatizo. Itajaribiwa tena baadaye.",
    } as Record<string, string>,
  },

  /** The web system for owners, managers and employees (docs/05-web-dashboard.md). */
  /** Writing an entry in words (docs/07-ai-model.md); web and phone. */
  assistant: {
    open: "Andika kwa maneno",
    title: "Andika kwa maneno",
    hint: "Andika kama unavyoongea, mfano: nimeuza sukari 3000 kwa mpesa, au Juma amelipa 5000.",
    label: "Kumbukumbu kwa maneno",
    read: "Soma",
    reading: "Inasoma…",
    notUnderstood:
      "Sijaelewa. Andika aina, kitu na kiasi, mfano: nimeuza sukari 3000. Au tumia fomu ya kawaida.",
    check: "Angalia kila kitu, kisha hifadhi. Hakuna kinachohifadhiwa bila wewe.",
    fromWords: (text: string) => `Kutoka kwa maneno: “${text}”`,
    guessed: "Nimekisia aina ya kumbukumbu. Hakikisha ni sahihi.",
    missing: (items: string[]) => `Haikupatikana: ${items.join(", ")}. Jaza mwenyewe.`,
    missingNames: {
      type: "aina",
      amount: "kiasi",
      customer: "mteja",
      description: "bidhaa au maelezo",
    } as Record<string, string>,
    newCustomer: (name: string) =>
      `Mteja mpya: ${name}. Mwongeze kwa “+ Mteja mpya”, kisha hifadhi.`,
    offline: "Kusoma maneno kunahitaji intaneti. Fomu ya kawaida inafanya kazi bila intaneti.",
    needsLink: "Kusoma maneno kunahitaji simu iunganishwe na duka mtandaoni (Mipangilio).",
    again: "Andika tena",
  },

  /** Packages (docs/06-admin-packages.md); used on the web and the phone. */
  package: {
    title: "Kifurushi",
    until: (date: string) => `Hadi ${date}`,
    noEnd: "Hakina tarehe ya mwisho",
    endsSoon: (date: string) =>
      `Kifurushi chako kinaisha ${date}. Lipia mapema ili usikose huduma za mtandaoni.`,
    includes: "Kinajumuisha",
    notIncluded: "Hakijumuishi",
    limits: (staff: number | null, phones: number | null) =>
      [
        staff === null ? "Wafanyakazi bila kikomo" : `Wafanyakazi hadi ${staff}`,
        phones === null ? "simu bila kikomo" : `simu hadi ${phones}`,
      ].join(", "),
    features: {
      sync: "Simu kutuma kumbukumbu mtandaoni",
      web_records: "Kuandika na kurekebisha kumbukumbu mtandaoni",
      staff: "Meneja na wafanyakazi",
      reports: "Muhtasari na ripoti",
      statements: "Taarifa za deni za wateja",
      assistant: "Kuandika kumbukumbu kwa maneno",
    } as Record<string, string>,
    missing: (feature: string) =>
      `Kifurushi chako hakijumuishi: ${feature}. Kumbukumbu zako bado zinaonekana na unaweza kuzipakua.`,
    payments: "Malipo",
    noPayments: "Bado hakuna malipo.",
    paidOn: "Tarehe",
    amount: "Kiasi",
    method: "Njia",
    reference: "Namba ya muamala",
    covers: "Kipindi",
    methods: {
      cash: "Taslimu",
      mpesa: "M-Pesa",
      tigopesa: "Tigo Pesa",
      airtel: "Airtel Money",
      halopesa: "HaloPesa",
      bank: "Benki",
      other: "Nyingine",
    } as Record<string, string>,
    staffCount: (n: number, max: number | null) =>
      max === null ? "" : `Wafanyakazi ${n} kati ya ${max} wanaoruhusiwa na kifurushi.`,
  },

  web: {
    phones: {
      title: "Simu zilizounganishwa",
      none: "Bado hakuna simu iliyounganishwa. Kwenye simu, fungua Mipangilio na uingie kwa barua pepe na nenosiri lako.",
      unnamed: "Simu",
      received: (n: number) => `Kumbukumbu ${n} zimepokelewa`,
      lastSync: (when: string) => `Mara ya mwisho: ${when}`,
      never: "Bado haijatuma",
    },
    title: "dukaLedger Mtandaoni",
    tagline: "Duka lako kwenye kompyuta: mauzo, madeni na wafanyakazi.",
    loginTitle: "Ingia kwenye duka lako",
    email: "Barua pepe",
    emailPlaceholder: "jina@mfano.com",
    password: "Nenosiri",
    login: "Ingia",
    noAccount: "Huna akaunti?",
    signup: "Fungua akaunti",
    haveAccount: "Una akaunti tayari?",
    signupTitle: "Fungua akaunti ya duka",
    signupHint: "Utakuwa mmiliki wa duka hili. Unaweza kuongeza wafanyakazi baadaye.",
    yourName: "Jina lako",
    openingDate: "Tarehe ya kuhesabu pesa ya droo",
    forgot: "Umesahau nenosiri?",
    forgotTitle: "Umesahau nenosiri",
    forgotHint: "Andika barua pepe ya akaunti yako. Tutakutumia kiungo cha kuweka nenosiri jipya.",
    sendLink: "Tuma kiungo",
    linkSent:
      "Kama barua pepe hii ina akaunti, tumetuma kiungo. Angalia barua pepe yako, pamoja na sehemu ya barua taka. Kiungo kinafanya kazi kwa saa 1 na mara moja tu.",
    backToLogin: "Rudi kwenye kuingia",
    resetTitle: "Weka nenosiri jipya",
    repeatPassword: "Andika nenosiri jipya tena",
    passwordsDiffer: "Manenosiri mawili hayafanani.",
    saveNewPassword: "Weka nenosiri",
    passwordReset: "Nenosiri limebadilishwa. Ingia sasa.",
    askNewLink: "Omba kiungo kipya",
    logout: "Toka",
    chooseShop: "Chagua duka",
    switchShop: "Badilisha duka",
    noShop: "Akaunti hii haina duka bado. Mwombe mmiliki wa duka akuongeze.",
    staffNoShop: "Wewe ni msimamizi wa mfumo. Duka zote ziko kwenye paneli ya utawala.",
    adminLink: "Fungua paneli ya utawala",
    roles: { owner: "Mmiliki", manager: "Meneja", employee: "Mfanyakazi" },
    menu: {
      overview: "Muhtasari",
      records: "Kumbukumbu",
      customers: "Wateja",
      closing: "Funga siku",
      staff: "Wafanyakazi",
      import: "Leta kutoka simu",
      settings: "Mipangilio",
    },
    menuOpen: "Fungua menyu",
    suspended:
      "Duka hili limesimamishwa. Unaweza kuona kumbukumbu, lakini huwezi kuongeza wala kubadilisha.",
    sessionEnded: "Muda wa kuingia umekwisha. Ingia tena.",
    offline: "Hakuna mawasiliano na seva. Angalia intaneti, kisha jaribu tena.",
    todayOnly: "Unaona kumbukumbu za leo tu.",
    newRecord: "Ongeza kumbukumbu",
    chooseType: "Aina ya kumbukumbu",
    recordedBy: "Imeandikwa na",
    receivedAt: "Imefika kwenye seva",
    voidedBy: "Imefutwa na",
    loadMore: "Onyesha zaidi",
    type: "Aina",
    customer: "Mteja",
    noCustomer: "Bila mteja",
    status: "Hali",
    active: "Hai",
    includeVoided: "Pamoja na zilizofutwa",
    exportCsv: "Pakua CSV",
    correctTitle: "Rekebisha kumbukumbu",
    correctReason: "Sababu ya kurekebisha",
    period: "Kipindi",
    last7: "Siku 7",
    last30: "Siku 30",
    custom: "Chagua tarehe",
    cashToday: "Pesa ya droo leo",
    debtsTotal: "Madeni yote",
    closedDays: "Siku zilizofungwa",
    salesCount: "Idadi ya mauzo",
    statement: "Taarifa ya deni",
    print: "Chapisha",
    change: "Badiliko",
    balanceAfter: "Salio",
    printedAt: (when: string) => `Imechapishwa ${when}`,
    noLines: "Hakuna deni wala malipo bado.",
    staffTitle: "Wafanyakazi",
    staffHint:
      "Mmiliki anaona kila kitu. Meneja anaona ripoti na anarekebisha kumbukumbu. Mfanyakazi anaongeza kumbukumbu na kuona za leo tu.",
    addPerson: "Ongeza mtu",
    personName: "Jina",
    role: "Kazi",
    firstPassword: "Nenosiri la kwanza",
    firstPasswordHint:
      "Mpe mtu huyu nenosiri hili. Kama tayari ana akaunti, ataendelea na nenosiri lake.",
    remove: "Ondoa",
    removeTitle: (name: string) => `Ondoa ${name} kwenye duka?`,
    removeBody: "Hataweza kuingia kwenye duka hili tena. Kumbukumbu alizoandika zitabaki.",
    resetPassword: "Weka nenosiri jipya",
    newPassword: "Nenosiri jipya",
    currentPassword: "Nenosiri la sasa",
    passwordChanged: "Nenosiri limebadilishwa",
    lastLogin: "Aliingia mwisho",
    never: "Bado",
    you: "Wewe",
    importTitle: "Leta kumbukumbu kutoka simu",
    importHint:
      "Kwenye simu, fungua Mipangilio na pakua nakala. Kisha chagua faili hilo hapa. Kumbukumbu zilizopo tayari hazitaletwa mara mbili.",
    chooseFile: "Chagua faili la nakala",
    importButton: "Leta kumbukumbu",
    importDone: (records: number, customers: number) =>
      `Zimeletwa: kumbukumbu ${records}, wateja ${customers}.`,
    importSkipped: (n: number) => `Zilizokuwepo tayari: ${n}.`,
    importRejected: (n: number) => `Hazikuletwa kwa sababu ya makosa: ${n}.`,
    importOpening: "Pesa ya mwanzo ya duka imechukuliwa kutoka simu.",
    account: "Akaunti yangu",
    shopDetails: "Taarifa za duka",
    closingToday: "Kufunga siku ya leo",
    closedBy: "Imefungwa na",
    roleNotAllowed: "Ukurasa huu ni wa mmiliki au meneja.",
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

/** Error codes from the server (dukaft-backend) that the phone does not have. */
export const serverErrorText: Record<string, string> = {
  credentials_required: "Andika barua pepe na nenosiri.",
  credentials_wrong: "Barua pepe au nenosiri si sahihi.",
  email_invalid: "Barua pepe si sahihi.",
  email_required: "Andika barua pepe.",
  reset_link_invalid: "Kiungo hiki hakifanyi kazi tena. Omba kiungo kipya.",
  email_taken: "Barua pepe hii tayari ina akaunti. Ingia badala yake.",
  name_invalid: "Jina ni refu mno.",
  name_required: "Andika jina.",
  phone_invalid: "Namba ya simu si sahihi.",
  password_required: "Andika nenosiri.",
  password_password_too_short: "Nenosiri ni fupi mno. Tumia herufi 8 au zaidi.",
  password_password_too_common: "Nenosiri hili ni rahisi mno kubahatisha.",
  password_password_entirely_numeric: "Nenosiri lisiwe namba tu.",
  password_password_too_similar: "Nenosiri linafanana sana na barua pepe au jina.",
  shop_name_required: "Andika jina la duka.",
  location_invalid: "Mahali ni refu mno.",
  margin_invalid: "Asilimia ya faida ni namba kamili kati ya 1 na 90.",
  signup_closed: "Kufungua akaunti mpya kumefungwa kwa sasa.",
  role_invalid: "Chagua kazi.",
  already_member: "Mtu huyu tayari yuko kwenye duka hili.",
  last_owner: "Duka lazima liwe na mmiliki angalau mmoja.",
  password_not_yours: "Huwezi kubadilisha nenosiri la mtu anayefanya kazi pia kwenye duka jingine.",
  use_own_password_page: "Badilisha nenosiri lako kwenye Mipangilio.",
  member_not_found: "Mtu huyu hayupo kwenye duka.",
  reason_required: "Andika sababu.",
  already_voided: "Kumbukumbu hii imeshafutwa.",
  record_not_found: "Kumbukumbu haijapatikana.",
  customer_not_found: "Mteja hajapatikana.",
  shop_not_found: "Duka halijapatikana.",
  backup_invalid: "Faili hili si nakala ya dukaLedger, au limeharibika.",
  shop_suspended: "Duka hili limesimamishwa. Huwezi kuongeza wala kubadilisha.",
  feature_not_included: "Kifurushi cha duka lako hakijumuishi hiki.",
  limit_staff: "Kifurushi cha duka lako kimefikia idadi ya wafanyakazi inayoruhusiwa.",
  limit_phones: "Kifurushi cha duka lako kimefikia idadi ya simu inayoruhusiwa.",
  role_not_allowed: "Huna ruhusa ya kufanya hivi.",
  method_invalid: "Chagua njia ya malipo.",
  category_invalid: "Chagua aina ya matumizi.",
  form_invalid: "Chagua pesa au bidhaa.",
  text_invalid: "Maandishi ni marefu mno.",
  type_invalid: "Chagua aina ya kumbukumbu.",
  timestamp_invalid: "Saa si sahihi.",
  id_invalid: "Kumbukumbu si sahihi.",
  record_invalid: "Kumbukumbu si sahihi.",
  range_invalid: "Tarehe ya kuanzia iwe kabla ya tarehe ya mwisho.",
  range_too_long: "Chagua kipindi kisichozidi mwaka mmoja.",
  page_invalid: "Ukurasa si sahihi.",
  token_invalid: "Muda wa kuingia umekwisha. Ingia tena.",
  token_expired: "Muda wa kuingia umekwisha. Ingia tena.",
  throttled: "Umejaribu mara nyingi mno. Subiri dakika moja, kisha jaribu tena.",
  network: "Hakuna mawasiliano na seva. Angalia intaneti, kisha jaribu tena.",
  unknown: "Kuna tatizo limetokea. Jaribu tena.",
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
