# Design standards

For the mobile app and the web dashboard. Both live in this repository and share one design.

## Base

| Concern       | Standard                                                                                        |
| ------------- | ----------------------------------------------------------------------------------------------- |
| Components    | shadcn/ui from `src/components/ui`, built on Radix                                              |
| Styling       | Tailwind CSS 4 with the colour tokens in `src/styles.css`                                       |
| Icons         | Lucide                                                                                          |
| Font          | Plus Jakarta Sans (400–800) with a system fallback; body text 15 px, as in the prototype        |
| Forms         | Plain React state; rules checked in `src/domain/validation.ts`, so screens and tests share them |
| Accessibility | WCAG 2.2 level AA                                                                               |

Use an existing component before writing a new one. Remove kit components that are still unused after the pilot.

## Visual direction

The look copies **`Mobile App Prototype.html`** (kept local, like the images in `design/`). It sets the style, not the content: screens follow our own records and flows. Comments in the code name the prototype's classes (`.jc`, `.remind`, `.dsheet` …) so the two can be compared.

| Prototype screen         | Our screen                                        |
| ------------------------ | ------------------------------------------------- |
| Job Finder home          | Home: shop pill, bell, reminder panel, cards row  |
| Jobs list                | Records: search, chips, filter sheet              |
| Job detail               | Record and customer pages: sheet, tabs, slide bar |
| Profile                  | Settings                                          |
| Wallet home (navy)       | Customers and debts, with gold **Lipa**           |
| Wallet statistics (navy) | Reports                                           |

The older images in `design/` are the background the prototype was drawn from.

### Look

- Frost white page, white cards with a hairline border and 24 px corners; night slate in dark mode.
- One sky-blue card per screen for the main figure; the drawer panel fades from light blue.
- Lists as rows: square icon tile or initials, then the title and amount on one line and the detail and time on a full-width line below.
- Pill chips that wrap onto a second line rather than run off the screen; the selected one filled blue.
- The main action on a detail page is the slide bar: a blue bar with the label in a white pill.
- Highlighted actions such as **Lipa** are gold.

### Consistency rules

- **Main tabs** (Nyumbani, Kumbukumbu, Wateja, Ripoti) and the add picker show the bottom bar and have no back button. Their title is large and on the left.
- **Task screens** (forms, closing, settings, record and customer pages) hide the bottom bar and have a back button with a centred title.
- **Dialogs** rise from the bottom as a sheet with a grab handle, the same as the filter sheet, on every screen size.
- **Icons only where they mean something**: a record type, an action or a direction. No emoji, badges, fake dropdown arrows, decorative bells or countdowns.
- **Layout holds from 320 px up**: grids instead of sideways-scrolling card rows, long names truncate with "…", amounts wrap rather than being cut.

### Surfaces

Utilities in `src/styles.css`, built on the colour tokens:

| Class              | Use                                                                 |
| ------------------ | ------------------------------------------------------------------- |
| `sheet`            | Cards and lists: card colour with a hairline border                 |
| `glass`            | The same with the soft shadow                                       |
| `float`            | Round buttons and the search bar: card colour and soft shadow       |
| `hero`             | The one "hot" card: sky gradient                                    |
| `brand`            | The add button                                                      |
| `slide`            | The main action bar                                                 |
| `tint`             | The reminder panel                                                  |
| `corner`           | The "Fungua ↗" corner on list cards                                 |
| `gold`             | **Lipa** and other highlighted actions                              |
| `bank` + `bank-bg` | Navy wallet screens; set by the app shell for customers and reports |
| `bank-glass`       | See-through tiles on navy                                           |
| `bank-sheet`       | The light sheet on navy (dark slate in dark mode)                   |

### Light and dark mode

Both modes are required, follow the phone's setting by default, and can be switched in settings.

| Token role      | Light                             | Dark                  | Wallet screens      |
| --------------- | --------------------------------- | --------------------- | ------------------- |
| Page background | Frost white `#f6f8fb`             | Night slate `#111821` | Navy gradient       |
| Card            | White                             | Slate `#1a232e`       | White glass         |
| Primary         | Sky blue, a shade darker          | Sky blue `#4cb4ec`    | Gold                |
| Main text       | Ink `#141a22`                     | Near-white            | White               |
| Secondary text  | Grey, darker than the prototype's | Grey-blue             | Soft blue `#cdd9ea` |

The wallet screens' few fixed colours (soft blue text, income green, spent pink) are typed into those two screens as in the prototype.

### Money colours

Brand blue is for navigation and actions. Money keeps its own meaning in both modes:

- Green: sales and money in. Red: expenses and money out. Orange or gold: debt.
- Always paired with a word, sign or arrow, never colour alone.

### Where we differ from the references

| Reference shows           | We do instead                                       | Why                                     |
| ------------------------- | --------------------------------------------------- | --------------------------------------- |
| Pale grey text on white   | Secondary text at least 4.5:1                       | Phones are used in bright shop light    |
| Sky blue text and chips   | A shade darker blue, at least 4.5:1                 | Same                                    |
| Sky-blue "hot" card       | Kept, with large bold text only (3:1)               | The user asked for this look            |
| White text on gold button | Dark text on gold                                   | White on gold is unreadable             |
| Strong background blur    | Light blur on headers only, or a flat fill fallback | Blur is slow on low-cost Android phones |
| Customer photos           | Initials in a coloured circle                       | We don't collect photos                 |
| Small 11–12 px labels     | Kept for secondary labels; names and amounts larger | The user asked for the prototype's look |
| English, `$` and `₹`      | Swahili text, `TSh 12,500`                          | Our users                               |

## Visual rules

- Colours come from tokens, never typed into a screen.
- Text contrast is at least 4.5:1, or 3:1 for large text, in light and dark mode.
- Touch targets are at least 48 × 48 px.
- Money is shown as `TSh 12,500`, through one shared formatter.

### Colour tokens

Defined in `src/styles.css` for light and dark mode. `src/styles.contrast.test.ts` checks every text and background pair at 4.5:1 in both modes, so a colour change that breaks contrast fails the tests.

- Each money colour has a matching `-foreground` token for text on a filled button.
- Brand blue (`primary`) is for navigation and actions; `gold` is the highlight action, with dark text.
- The mode follows the phone unless the user picks light or dark; the choice is kept on the device.

## Layout and spacing

From the spacing cheat sheet, on a 390 px wide phone:

| Item                 | Value                                        |
| -------------------- | -------------------------------------------- |
| Grid                 | 4 columns, 20 px side margin, 20 px gutter   |
| Spacing scale        | Multiples of 4 px                            |
| Gap between sections | 24 px                                        |
| Card corners         | About 24 px; chips and buttons fully rounded |

| Screen | Mobile counter                    | Web dashboard                            |
| ------ | --------------------------------- | ---------------------------------------- |
| Shape  | One column                        | Sidebar and wide content                 |
| Nav    | Bottom bar with raised add button | Sidebar, navy in both modes              |
| Data   | Card rows                         | Tables that become card rows when narrow |

## Behaviour

- Every screen handles empty, loading, error and offline states.
- Saving shows a clear confirmation.
- Voiding and restoring a backup ask for confirmation first.
- Errors say what to do next, in Swahili.
- Animations are short and switched off when the phone asks for reduced motion.

## Language

- All visible text is Swahili, kept in one place rather than inside components.
- The page language is set to `sw`.
- A local speaker reviews the wording.

## Code

```text
src/
  routes/          screens only: layout and wiring
  features/<name>/ components and logic for sales, customers, closing...
  domain/          record types and money calculations, with no React
  storage/         saving, backup and later sync
  components/      shared components, with ui/ for the kit
```

- Money calculations live in `domain/` and have tests.
- Screens never read or write storage directly.
- TypeScript stays strict; `npm run lint` passes before a task is ticked.

## Reference images

The images in `design/` appear to be other designers' published work (the Job Finder set is signed @siren.uix). Use them as inspiration only: don't copy their logos, photos or exact layouts into the product, and don't commit them to a public repository without permission.
