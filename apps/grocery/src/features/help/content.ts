/**
 * What the help screen says, as data rather than markup.
 *
 * Kept separate from the page for two reasons: the copy is the part that goes stale when a
 * gesture changes, so it should be reviewable without reading JSX around it; and the Android
 * client carries the same screen with its own (different) gestures, so having both apps hold
 * their help as a list of sections makes the two easy to diff when the clients converge.
 *
 * Every line here describes what this web client does today. Where a control exists but does
 * nothing, that is said rather than omitted -- a help page that quietly skips a control is how
 * somebody ends up assuming it works.
 */

/** The gestures this app actually uses. `press` exists only to say that it does nothing here. */
export type GestureKind = 'tap' | 'swipe' | 'scroll' | 'press'

export type HelpBlock =
  | { kind: 'text'; body: string }
  | { kind: 'gesture'; gesture: GestureKind; verb: string; what: string; then?: string }
  | { kind: 'rows'; rows: { term: string; detail: string }[] }
  | { kind: 'note'; body: string; tone?: 'info' | 'warn' }

export interface HelpSection {
  /** Stable anchor, also the React key. */
  id: string
  title: string
  blocks: HelpBlock[]
}

export const HELP_INTRO =
  'Most of this app is a tap. A few things are a tap on something that does not look tappable, which is what this page is for.'

export const HELP_TABS: { name: string; blurb: string }[] = [
  { name: 'Need', blurb: 'The list itself. Add items, adjust them, remove them.' },
  { name: 'Planning', blurb: "Re-add things you've bought before, one tap each." },
  { name: 'Shopping', blurb: "Pick the store you're standing in, then check items off." },
  { name: 'Settings', blurb: 'The gear at the top. Your account, stores, categories, and deleting your data.' },
]

export const HELP_SECTIONS: HelpSection[] = [
  {
    id: 'gestures',
    title: 'Every gesture',
    blocks: [
      {
        kind: 'text',
        body: 'There are four, and two of them are just a tap. Nothing here responds to a long press.',
      },
      {
        kind: 'gesture',
        gesture: 'tap',
        verb: 'Tap an item',
        what: "Opens the item's edit drawer",
        then: 'Category, quantity and store availability all live in there. The row gives no hint that it opens, which is why this is the one people miss.',
      },
      {
        kind: 'gesture',
        gesture: 'swipe',
        verb: 'Swipe an item left',
        what: 'Slides a red Delete button out from the right edge',
        then: 'Then tap the red button. The row slides back if you let go early. Need list only, and only while the item is closed.',
      },
      {
        kind: 'gesture',
        gesture: 'scroll',
        verb: 'Drag a row of chips sideways',
        what: 'Scrolls store chips that run off the edge',
        then: "The store row inside an item's drawer scrolls when you have more stores than fit.",
      },
      {
        kind: 'gesture',
        gesture: 'press',
        verb: 'Long press',
        what: 'Not used anywhere in this app',
        then: "If you've been holding an item to change its store, that is why it never worked. Tap it instead.",
      },
    ],
  },
  {
    id: 'adding',
    title: 'Adding items',
    blocks: [
      {
        kind: 'gesture',
        gesture: 'tap',
        verb: 'Tap the + button',
        what: 'At the end of the bottom bar on the Need tab, opens the add sheet',
        then: 'On a wide screen there is no button: the form is always open beside the list.',
      },
      {
        kind: 'rows',
        rows: [
          {
            term: 'Item name',
            detail:
              'Suggestion chips appear as you type. They come from a short built-in list of common groceries, not from your own history.',
          },
          {
            term: 'Quantity',
            detail: 'Free text, starts at 1. "2 lbs" and "a bunch" are both fine.',
          },
          {
            term: 'Category',
            detail: 'Defaults to Uncategorized. The list is whatever you have set up in Settings.',
          },
        ],
      },
      {
        kind: 'note',
        body: 'Items group under their category heading, sorted alphabetically inside each group. Tap a heading to fold its group away. Uncategorized sits at the bottom.',
      },
    ],
  },
  {
    id: 'adjusting',
    title: 'Adjusting an item',
    blocks: [
      {
        kind: 'text',
        body: 'Tap the item. It widens and reveals a drawer with everything you can change. Tap the check to close it again.',
      },
      {
        kind: 'rows',
        rows: [
          { term: 'Top row', detail: 'The trash icon deletes the item. The check just closes the drawer.' },
          { term: 'Middle row', detail: 'Category dropdown, and the minus and plus that step the quantity.' },
          {
            term: 'Bottom row',
            detail: 'Store chips. Tap one to toggle whether this item is available there. Lit means yes.',
          },
        ],
      },
      {
        kind: 'rows',
        rows: [
          { term: 'Quantity "2"', detail: 'Steps to 3 or down to 1. Never below 1.' },
          { term: 'Quantity "2 lbs"', detail: 'Steps the number and keeps the unit: "3 lbs".' },
          {
            term: 'Quantity "a bunch"',
            detail: 'No number to step, so plus replaces it with "2" and minus with "1". Lead with a number to keep your wording.',
          },
        ],
      },
      {
        kind: 'note',
        body: '"No stores configured" in the store row means you have not added any yet. Settings, then Stores.',
      },
    ],
  },
  {
    id: 'removing',
    title: 'Removing an item',
    blocks: [
      {
        kind: 'gesture',
        gesture: 'swipe',
        verb: 'Swipe the item left, then tap Delete',
        what: 'A red button slides out from under the row',
        then: 'Or open the item and tap the trash icon in the drawer. Same result, no swipe needed.',
      },
      {
        kind: 'rows',
        rows: [
          { term: 'Never bought', detail: 'Deleted outright. Nothing remembers it.' },
          {
            term: 'Bought before',
            detail: 'Leaves your list but is kept as history, so it can come back as a recommendation on Planning.',
          },
        ],
      },
    ],
  },
  {
    id: 'stores',
    title: 'Stores',
    blocks: [
      {
        kind: 'text',
        body: 'Stores exist so that standing in one shop shows you only what you can buy there. Three places touch them.',
      },
      {
        kind: 'rows',
        rows: [
          {
            term: 'Settings',
            detail:
              'Stores: add, rename, reorder, delete. The order you set here is the order stores appear everywhere else.',
          },
          {
            term: 'Need tab',
            detail: 'Open an item and tap store chips to say where it is available. An item can be available at several.',
          },
          { term: 'Shopping tab', detail: 'Tap the store you are physically at. The list filters to it.' },
        ],
      },
      {
        kind: 'note',
        body: 'An item with no stores set shows up at every store. Once it has at least one, it is hidden at the stores you did not pick.',
      },
    ],
  },
  {
    id: 'recommendations',
    title: 'Recommendations',
    blocks: [
      {
        kind: 'text',
        body: "Planning's Recommendations tray is built from items you have completed a trip with before, ranked by how often you have bought them, capped at ten. Anything a trip bought in the last 36 hours stays out of it, so what you just brought home is not the first thing it suggests.",
      },
      {
        kind: 'gesture',
        gesture: 'tap',
        verb: 'Tap a recommendation',
        what: 'Adds it to your Need list and removes the card from the tray',
        then: 'It arrives with quantity 1 and no category, and no store: where something is bought is settled while shopping, not while planning.',
      },
      {
        kind: 'note',
        tone: 'warn',
        body: 'There is no swipe-to-dismiss here. A card leaves the tray when you add it, or when the item is already on your list.',
      },
    ],
  },
  {
    id: 'trip',
    title: 'Shopping a trip',
    blocks: [
      {
        kind: 'rows',
        rows: [
          {
            term: '1. Pick a store',
            detail: 'Your choice is remembered between launches. To move to another store, tap the store\u2019s name at the top.',
          },
          {
            term: '2. Tap items',
            detail: 'Each tap ticks an item off where it is. Tap it again to put it back.',
          },
          { term: '3. Finish', detail: 'A Finish trip button appears in the bottom bar once anything is ticked.' },
        ],
      },
      {
        kind: 'gesture',
        gesture: 'tap',
        verb: 'Tap Finish trip',
        what: 'Asks before doing anything',
        then: 'That\u2019s a wrap files every checked item away and counts it as bought, which is what feeds the recommendation tray. Unchecked items stay exactly where they are.',
      },
      {
        kind: 'note',
        body: 'The number at the top is how many items are left to get at this store, so it reads differently at different stores.',
      },
    ],
  },
  {
    id: 'sharing',
    title: 'Lists and sharing',
    blocks: [
      {
        kind: 'gesture',
        gesture: 'tap',
        verb: "Tap the list's name",
        what: 'Opens the list menu from the top bar',
        then: 'Every list you have, to switch between, then New list, Rename, Share, Check-off link, Join a list and Delete. Delete is not offered for your last list.',
      },
      {
        kind: 'rows',
        rows: [
          {
            term: 'Share',
            detail:
              'Makes an invite link for the list you are on. Send invite link hands it to your phone\u2019s share sheet, or copy it. Whoever opens it signs in and joins \u2014 nothing to install first. It works once, and lasts an hour.',
          },
          {
            term: 'The code under the link',
            detail:
              'The same invite, as 8 characters, for somebody you cannot send a link to. Read it out and they type it into Join a list.',
          },
          {
            term: 'Check-off link',
            detail:
              'Lends the list to somebody for one trip. They open the link, see what is needed and check it off, with no account. Pick one store or the whole list, and how long it works. What they check shows as \u201cvia shared link\u201d in your cart, and you can turn a link off early.',
          },
          { term: 'Join a list', detail: 'Paste the link or type the 8 characters. The app joins, pulls everything down, and switches you to it.' },
          {
            term: 'Switching lists',
            detail: 'Changes which list the whole app shows. Stores and categories belong to a list, so they change too.',
          },
          {
            term: 'Delete',
            detail: 'Asks first, then removes the list for everyone on it once it syncs.',
          },
        ],
      },
    ],
  },
  {
    id: 'sync',
    title: 'Sync and offline',
    blocks: [
      {
        kind: 'text',
        body: 'The round icon in the top bar is both the status light and the sync button. Tap it any time to push and pull immediately.',
      },
      {
        kind: 'rows',
        rows: [
          { term: 'A tick', detail: 'Up to date. Tap it for the time of the last sync.' },
          { term: 'Spinning', detail: 'Syncing right now.' },
          { term: 'A mark with a dot', detail: 'Nothing has synced in over 24 hours. Tap it, and check your signal.' },
        ],
      },
      {
        kind: 'text',
        body: "A small pulsing dot beside an item's name means that item has a change that has not reached the server yet.",
      },
      {
        kind: 'rows',
        rows: [
          { term: 'On open', detail: 'Every launch, as soon as you are signed in.' },
          { term: 'After a change', detail: 'About a second after you stop editing.' },
          { term: 'Back online', detail: 'The moment the device regains a connection.' },
        ],
      },
      {
        kind: 'note',
        body: 'Offline is a supported way to use this app. Add, edit, check off and delete with no signal; changes queue and go up when you are back. Losing the network never signs you out.',
      },
    ],
  },
  {
    id: 'install',
    title: 'Installing and updates',
    blocks: [
      {
        kind: 'text',
        body: "Installed from the browser's Add to Home Screen menu, it opens straight to your list with no browser chrome and launches from its own cache, so it opens in a shop with bad signal.",
      },
      {
        kind: 'gesture',
        gesture: 'tap',
        verb: 'Tap Reload on the update banner',
        what: '"A new version is ready" appears just above the + button',
        then: 'Dismissing it only hides it. Nothing is lost by ignoring it.',
      },
      {
        kind: 'text',
        body: 'Ignoring it is fine: a new version installs itself once you put the app away for a while, so the next time you open it you are simply on the new one. There is nothing you have to close.',
      },
      {
        kind: 'text',
        body: 'The app checks for a new version once an hour, every time you bring it back to the foreground, and again as you leave it.',
      },
      {
        kind: 'note',
        tone: 'warn',
        body: 'If a device gets stuck on a broken version, open the app with ?sw=off on the end of the address. That clears the cached app and stops it reinstalling; ?sw=on puts it back.',
      },
    ],
  },
  {
    id: 'settings',
    title: 'Settings',
    blocks: [
      {
        kind: 'rows',
        rows: [
          {
            term: 'Appearance',
            detail:
              'System, Light or Dark. System follows whatever the phone or computer is set to, and is what you get until you choose otherwise. The choice is per device -- it is not synced, so a phone and a laptop can differ.',
          },
          { term: 'Stores', detail: 'Add, rename, reorder, delete.' },
          {
            term: 'Categories',
            detail:
              'The same, plus an emoji each. Category order here sets the order of the headings on Need and Shopping. A list with no categories offers a recommended set in one tap.',
          },
          {
            term: 'Delete my data',
            detail: 'Erases your account and everything in it, from the server and from this device, and signs you out. It asks first and cannot be undone. If the server cannot be reached, nothing is deleted.',
          },
        ],
      },
    ],
  },
]
