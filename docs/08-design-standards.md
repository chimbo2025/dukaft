# Design standards

For the mobile app and the web dashboard. Both live in this repository and share one design.

## Base

| Concern       | Standard                                                                                                       |
| ------------- | -------------------------------------------------------------------------------------------------------------- |
| Components    | shadcn/ui from `src/components/ui`, built on Radix                                                             |
| Styling       | Tailwind CSS 4 with the colour tokens in `src/styles.css`                                                      |
| Icons         | Lucide                                                                                                         |
| Font          | Poppins (400–700) with a system fallback; `font-bold` is medium and `font-extrabold` semibold, for a calm look |
| Forms         | Plain React state; rules checked in `src/domain/validation.ts`, so screens and tests share them                |
| Accessibility | WCAG 2.2 level AA                                                                                              |

Use an existing component before writing a new one. Remove kit components that are still unused after the pilot.

## Visual direction

Reference images are in `design/` (kept local, see [Reference images](#reference-images)). They set the style, not the content: screens follow our own records and flows.

| Image                                            | Use it for                                   |
| ------------------------------------------------ | -------------------------------------------- |
| `Creative & Modern UI design of Banking app.jpg` | Overall look; dark mode                      |
| The five "Job Finder" images                     | Light mode, cards, chips, search, bottom bar |
| `a79a692d...jpg` (spacing cheat sheet)           | Grid and spacing                             |

### Look

- Soft, layered cards with large rounded corners, gentle shadows and a light frosted feel.
- A strong header area for the day's key figure, like the banking app's balance card.
- Lists as rows: icon or initials, name, small detail line, amount on the right, direction arrow.
- Pill-shaped filter chips; the selected one filled with the brand colour.
- One highlighted action per row where needed, like "Pay Now", which becomes **Lipa** (repay) on debts.
- Bottom bar with a raised central button, which is our **add entry** button.

### Surfaces

Utilities in `src/styles.css`, built on the colour tokens:

| Class                     | Use                                                                        |
| ------------------------- | -------------------------------------------------------------------------- |
| `glass`                   | Cards: translucent card colour, thin light border, soft shadow             |
| `hero`                    | The one highlight card per screen: sky gradient (light), navy glass (dark) |
| `brand`                   | The add button and avatars: brand gradient with a glow                     |
| `tint`                    | Panels such as drawer cash, like the references' reminder card             |
| `sheet` + `surface-light` | Lists: a light sheet in both modes, as in the banking app                  |

The bottom bar floats, with light blur only there. The add button is a rounded diamond.

### Light and dark mode

Both modes are required, follow the phone's setting by default, and can be switched in settings.

| Token role       | Light (Job Finder)          | Dark (Banking app)                 |
| ---------------- | --------------------------- | ---------------------------------- |
| Page background  | Near-white with a cool tint | Deep navy                          |
| Card             | White                       | Lighter navy, slightly translucent |
| Primary (brand)  | Sky blue                    | Sky blue, lightened                |
| Highlight action | Gold                        | Gold                               |
| Main text        | Dark navy                   | Near-white                         |
| Secondary text   | Mid grey-blue               | Light grey-blue                    |

Exact values are set in task 1 of the [mobile pilot](02-mobile-pilot.md) and must pass the contrast rules below in **both** modes.

### Money colours

Brand blue is for navigation and actions. Money keeps its own meaning in both modes:

- Green: sales and money in. Red: expenses and money out. Orange or gold: debt.
- Always paired with a word, sign or arrow, never colour alone.

### Where we differ from the references

| Reference shows           | We do instead                                       | Why                                     |
| ------------------------- | --------------------------------------------------- | --------------------------------------- |
| Pale grey text on white   | Secondary text at least 4.5:1                       | Phones are used in bright shop light    |
| White text on gold button | Dark text on gold                                   | White on gold is unreadable             |
| Strong background blur    | Light blur on headers only, or a flat fill fallback | Blur is slow on low-cost Android phones |
| Customer photos           | Initials in a coloured circle                       | We don't collect photos                 |
| Small 11–12 px labels     | At least 14 px; amounts larger                      | Readability for all ages                |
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
