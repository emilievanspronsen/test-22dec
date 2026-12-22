import { useEffect, useRef, useState } from 'react'
import type { ComponentType, ReactNode } from 'react'
import { hourly, standard, type Timeline } from './slots'

export type PickerProps = {
  timeline: Timeline
  value: number | null
  onChange: (position: number) => void
}

type Screen = 'start' | 'discover' | 'orders' | 'basket' | 'detail' | 'end'
type DeliverySlot = { weekday: string; date: string; time: string; feeCents: number; sameDay: boolean }
const weekdays: Record<string, string> = {
  Mo: 'Montag', Di: 'Dienstag', Mi: 'Mittwoch', Do: 'Donnerstag', Fr: 'Freitag', Sa: 'Samstag',
}
const days = ['Di|22 Dez.', 'Mi|23 Dez.', 'Do|24 Dez.', 'Fr|25 Dez.', 'Sa|26 Dez.', 'Mo|28 Dez.', 'Di|29 Dez.', 'Mi|30 Dez.', 'Do|31 Dez.', 'Fr|1 Jan.', 'Sa|2 Jan.', 'Mo|4 Jan.', 'Di|5 Jan.', 'Mi|6 Jan.', 'Do|7 Jan.', 'Fr|8 Jan.', 'Sa|9 Jan.', 'Mo|11 Jan.', 'Di|12 Jan.', 'Mi|13 Jan.', 'Do|14 Jan.', 'Fr|15 Jan.', 'Sa|16 Jan.', 'Mo|18 Jan.', 'Di|19 Jan.', 'Mi|20 Jan.', 'Do|21 Jan.', 'Fr|22 Jan.', 'Sa|23 Jan.']
const hourlyFeeCents = 200
const sameDaySlots = [
  { time: '20:00 - 22:00', feeCents: 400 },
  { time: '21:00 - 22:00', feeCents: 350 },
]
const sameDayPrice = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' })
const fixedSlots = [['7:00 - 8:00', 350], ['8:00 - 10:00', 200], ['15:00 - 17:00', 200], ['17:00 - 18:00', 350], ['18:00 - 19:00', 350], ['19:00 - 21:00', 200], ['20:30 - 21:30', 350], ['20:30 - 21:30', 350]] as const
const sharedSlots = ['10:00 - 13:00', '13:00 - 17:00', '21:00 - 22:00']

function feeLabel(cents: number) {
  return `${(cents / 100).toFixed(2)} €`
}

function orderSummary(feeCents: number) {
  const beforeDiscount = 8163 + feeCents
  const discount = 1045
  const amount = (cents: number) => (cents / 100).toFixed(2)
  return {
    discount: amount(-discount),
    delivery: feeCents ? amount(feeCents) : 'Gratis',
    original: amount(beforeDiscount),
    total: amount(beforeDiscount - discount),
  }
}

const basket: [file: string, name: string, price: string, size: string, color: string, detailCrop: string, oldPrice?: string, strike?: string][] = [
  ['5b249979e548ab84', 'Bananen', '1.34', '1 kilo', '#e7ecd7', 'size-full object-cover', '1.49', 'a9a5decb28cca840'],
  ['04b054831489f8b4', 'Paprika rot', '1.43', '500g', '#e7ecd7', 'size-full object-cover'],
  ['fdec142df7ad4b44', 'Salatgurke', '1.16', '1 Stück mind. 300g', '#e7ecd7', 'size-full object-contain'],
  ['dac9fcb519bc6391', 'Zucchini', '0.71', '1 Stück', '#e7ecd7', 'size-full object-cover'],
  ['a056226c591bc745', 'Fettarme H-Milch 1,5 %', '0.85', '1L', '#e3eeee', 'left-[10.67%] top-[10.08%] size-[81.23%]'],
  ['7840d90a301e0d2e', 'Deutsche Markenbutter', '1.05', '250g', '#e3eeee', 'left-[12.25%] top-[21.35%] h-[57.16%] w-[76.21%]'],
  ['5ad446cb1c55389b', 'Mozzarella 45 %', '0.85', '125g', '#e3eeee', 'size-full object-cover'],
  ['0395b676cd3c9983', 'Fruchtquark Erdbeere Schoko', '0.89', '10er Pack', '#e3eeee', 'left-[16.6%] top-[16.47%] size-[66.01%]'],
  ['e3a9b47f210cf007', 'Fruchtquark Zabaione Schoko', '0.89', '10er Pack', '#e3eeee', 'left-[16.6%] top-[16.84%] size-[67.1%]'],
  ['7840d90a301e0d2e', 'Speisequark 20%', '0.69', '250g', '#e3eeee', 'left-[13.04%] top-[22.28%] h-[55.43%] w-[73.91%]'],
  ['ddbf6985fdf18410', 'Skyr Natur', '2.99', 'Edeka Herzstücke · 1 kg', '#e3eeee', 'left-[6.58%] top-[6.52%] size-[86.56%]'],
  ['d1abc3bf7b5d1d18', 'Eier Freilandhaltung', '2.99', '10er Pack', '#e3eeee', 'size-full object-cover'],
  ['58d58c1380982d66', 'Lotus Sandwich', '3.69', '4x80ml', '#f0e8dd', 'left-[11.55%] top-[11.96%] size-[76.74%]', '3.99', '8b52676fdac048e0'],
  ['3d056389ee3e8ef0', 'Passata Rustica Classica', '1.99', '690g', '#f0e8dd', 'left-[8.67%] top-[9.63%] size-[80.46%]'],
  ['038b93f710a867f0', 'Color Pulver Tiefenrein', '21.99', '72 WL', '#ebe9e5', 'left-[8.67%] top-[9.63%] size-[80.46%]', '26.99', '7bdfecd00c3a4da3'],
  ['84b89da358415f4a', 'Nesquik Duo Cereals', '3.99', '325g', '#f0e8dd', 'left-[20.69%] top-[10.58%] h-[79.27%] w-[57.6%]'],
  ['b120ffba94807f26', 'Zahnpasta Komplett Extra Frisch', '1.69', '75ml', '#ebe9e5', 'left-[6.41%] top-[6.41%] size-[86.33%]'],
]
const overviewImages = [
  ['fdec142df7ad4b44', '#e7ecd7', 'size-full object-contain'],
  ['d1abc3bf7b5d1d18', '#e3eeee', 'size-full object-cover'],
  ['ddbf6985fdf18410', '#e3eeee', 'size-full object-cover'],
  ['d9facfeddd989cb0', '#e7ecd7', 'size-full object-cover'],
  ['3d056389ee3e8ef0', '#f0e8dd', 'left-[10.49%] top-[9.82%] size-[80.43%]'],
  ['038b93f710a867f0', '#f0e8dd', 'left-[10.79%] top-[10.35%] size-[79.61%]'],
  ['a056226c591bc745', '#e3eeee', 'left-[10.71%] top-[10.73%] size-[79.74%]'],
  ['dac9fcb519bc6391', '#e7ecd7', 'size-full object-cover'],
  ['5ad446cb1c55389b', '#e3eeee', 'size-full object-cover'],
  ['84b89da358415f4a', '#f0e8dd', 'left-[20.04%] top-[8.93%] w-[60.88%] h-[83.78%]'],
  ['ab5df562b2ee060d', '#e3eeee', 'left-[15.89%] top-[15.06%] size-[68.72%]'],
  ['e3a9b47f210cf007', '#e3eeee', 'left-[11.91%] top-[12.29%] size-[74.46%]'],
  ['58d58c1380982d66', '#f0e8dd', 'left-[4.8%] top-[4.67%] size-[90.32%]'],
  ['04b054831489f8b4', '#e7ecd7', 'size-full object-cover'],
  ['0395b676cd3c9983', '#e3eeee', 'left-[14.07%] top-[14.07%] size-[71.64%]'],
  ['b120ffba94807f26', '#ebe9e5', 'left-[7.62%] top-[7.84%] size-[83.75%]'],
  ['7840d90a301e0d2e', '#e3eeee', 'left-[13.66%] top-[23.56%] w-[71.85%] h-[53.89%]'],
]
const tabs = [
  ['Entdecken', '7a6d93e26917ae32', '4fa24ead4abc2f2d'],
  ['Favoriten', '1a137e8fb741f1c6', '0cf9e458908aeda4'],
  ['Kochen', '2b1ce133822bc86f', '2b1ce133822bc86f'],
  ['Suchen', '2052a6105329b998', '2052a6105329b998'],
  ['Bestellung', '686861c4baa68180', 'a5ac607d19c30a35'],
]
const semibold = "[font-family:'Inter:Semi_Bold',sans-serif] font-semibold"
const medium = "[font-family:'Inter:Medium',sans-serif] font-medium"
const indicatorInset = 'pb-[max(10px,env(safe-area-inset-bottom,0px))]'
const panel = 'border border-[#33333314] bg-white'
const green = `min-h-11 w-full cursor-pointer rounded-2xl bg-[#295813] px-4 py-2 text-white hover:bg-[#214311] ${medium}`

function Art({ file, className = '', alt = '', fallback = '·' }: { file: string; className?: string; alt?: string; fallback?: string }) {
  const [failed, setFailed] = useState(false)
  return failed ? <span className={`grid place-items-center bg-[#f8f5f2] text-[#5b534e] ${className}`} aria-hidden={!alt}>{alt || fallback}</span>
    : <img className={`block shrink-0 ${className}`} src={file.startsWith('/') ? file : `/planner/${file}`} alt={alt} draggable={false} onError={() => setFailed(true)} />
}

function Footer({ screen, onPage, scenario, weekday }: { screen: Screen; onPage: (screen: Screen) => void; scenario: number; weekday?: string }) {
  return <nav aria-label="Hauptnavigation" className={`relative z-10 shrink-0 bg-white px-2 ${indicatorInset} shadow-[inset_0_1px_0_#f8f5f2]`}>
    <ul className="mx-auto grid max-w-2xl grid-cols-5">
      {tabs.map(([label, home, other], index) => {
        const active = screen === 'discover' ? index === 0 : index === 4
        const contents = <>
          <span className="relative inline-flex">
            <Art key={screen} file={`${screen === 'discover' && index !== 0 ? home : screen === 'discover' ? other : index === 0 ? home : other}.svg`} className="size-8" />
            {index === 4 && <span className={`absolute -right-3 top-1 rounded-full bg-[#e1171e] px-1 text-[10px] leading-[14px] text-white ${medium}`}>{screen === 'basket' && scenario === 1 ? 18 : 34}</span>}
          </span>
          <span className={`${medium} text-[10px] leading-3 tracking-[0.1px]`}>{index === 4 && weekday ? weekday : label}</span>
        </>
        const classes = `flex min-h-[52px] w-full flex-col items-center justify-center ${active ? 'text-[#e1171e]' : 'text-[#5b534e]'}`
        return <li key={label}>{index === 0 || index === 4
          ? <button type="button" aria-current={active ? 'page' : undefined} className={`${classes} cursor-pointer`} onClick={() => onPage(index === 0 ? 'discover' : 'orders')}>{contents}</button>
          : <span className={classes}>{contents}</span>}</li>
      })}
    </ul>
  </nav>
}

function Welcome({ ended, back, onChoose }: { ended: boolean; back: () => void; onChoose: (scenario: number) => void }) {
  if (!ended) return <main className="flex min-h-dvh flex-col items-center justify-center gap-8 bg-[#333] px-12 pb-5">
    <h1 tabIndex={-1} className="sr-only">Szenario wählen</h1>
    {[1, 2].map((scenario) => <button
      type="button"
      key={scenario}
      onClick={() => onChoose(scenario)}
      className={`${medium} flex h-[41px] w-full shrink-0 cursor-pointer items-center justify-center rounded-2xl bg-[#f8f5f2] py-3 text-[14px] leading-[normal] tracking-[-0.09px] whitespace-nowrap text-[#333] focus-visible:outline-white`}
    >
      Szenario {scenario} ansehen
    </button>)}
  </main>

  return <main lang="de" className="relative grid min-h-dvh place-items-center bg-[#333] px-10 pb-5 text-white motion-safe:animate-[planner-dissolve_300ms_ease-out]">
    <button type="button" aria-label="Zurück" onClick={back} className="absolute inset-x-0 top-[max(32px,env(safe-area-inset-top,0px))] flex h-14 cursor-pointer items-center justify-between px-6"><Art file="f682bacdaa187940.svg" className="size-6" fallback="←" /><Art file="30bb7a4d616ab975.svg" className="size-6" /></button>
    <div className="flex w-full max-w-[295px] flex-col gap-5 text-center">
      <h1 tabIndex={-1} className="pb-5 [font-family:'Plus_Jakarta_Sans:Bold',sans-serif] text-[22px] leading-[normal] font-bold tracking-[-0.18px] text-[#fcfaf9]">Szenario beendet</h1>
      <button type="button" onClick={() => onChoose(0)} className={`${medium} min-h-11 cursor-pointer rounded-2xl bg-[#f8f5f2] px-3 py-3 text-[14px] leading-[normal] tracking-[-0.09px] text-[#333] hover:bg-white`}>Zum Anfang</button>
    </div>
  </main>
}

function ProductStrip({ label, className, children }: { label: string; className: string; children: ReactNode }) {
  const drag = useRef({ x: 0, scroll: 0 })
  return <div
    role="group"
    aria-label={label}
    tabIndex={0}
    className={`flex cursor-grab overflow-x-auto overscroll-x-contain select-none active:cursor-grabbing [scrollbar-width:none] ${className}`}
    onPointerDown={(event) => {
      // Keep native inertial scrolling on touchscreens and trackpads.
      if (event.pointerType !== 'mouse' || event.button !== 0) return
      drag.current = { x: event.clientX, scroll: event.currentTarget.scrollLeft }
      event.currentTarget.setPointerCapture(event.pointerId)
    }}
    onPointerMove={(event) => {
      if (event.pointerType === 'mouse' && event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.scrollLeft = drag.current.scroll + drag.current.x - event.clientX
      }
    }}
  >{children}</div>
}

function ProductTile({ file, color, crop, small = false }: { file: string; color: string; crop: string; small?: boolean }) {
  return <div
    className={`relative shrink-0 overflow-hidden rounded-xl ${small ? 'size-14' : 'size-[167px]'}`}
    style={{ backgroundColor: color, backgroundImage: 'radial-gradient(71% 47% at 50% 65%, #fffc, transparent)' }}
  >
    <Art file={`${file}.png`} className={`pointer-events-none absolute ${crop}`} />
  </div>
}

function ProductInfo({ detail, name, price, oldPrice, size }: {
  detail: string; name: string; price: string; oldPrice?: string; size?: string
}) {
  return <div className="flex flex-col gap-0.5 px-2 pt-2 pb-3">
    <p className={`${medium} text-xs leading-4 text-[#5b534e]`}>{detail}</p>
    <p className={`${semibold} text-sm leading-5 tracking-[-0.09px]`}>{name}<Art file="/assets/c3e6efd3fd0e6134.svg" className="inline-block size-4 align-[-3px]" /></p>
    <p className={`mt-0.5 [font-family:'Inter:Bold',sans-serif] text-base leading-5 font-bold tracking-[-0.18px] ${oldPrice ? 'text-[#b40117]' : 'text-[#333]'}`}>
      {price} {oldPrice && <del className="[font-family:'Inter:Regular',sans-serif] text-xs font-normal text-[#5b534e]">{oldPrice}</del>}
    </p>
    {size && <p className="text-xs leading-4 text-[#5b534e]">{size}</p>}
  </div>
}

function Discover({ scenario, onOrders, onPlanner }: { scenario: number; onOrders: () => void; onPlanner: () => void }) {
  const featured = [
    ['bbebd761327dcbd9', 'Volle Antioxidations-Power für dich', 'Superfrucht Heidelbeere'],
    ['a5f70fbed664506e', 'Wie wär’s mal mit ....', 'Knusper-Schnitzel mit Kartoffelsalat'],
  ]
  const frequent = [
    ['9af3836b8d2a974a', 'Bananen', '5 - 6 Bananen', '1.34', '690g • €1.95/kg', '#e7ecd7', 'inset-0 size-full', '1.49'],
    ['ab3f7a756187379d', 'Skyr Natur', 'Edeka', '2.99', '1 KG', '#e3eeee', 'left-[23.6px] top-[18.15px] w-[118.098px] h-[130.696px]'],
    ['040fabb4980a5bdd', 'Eier', 'Gut&Günstig', '2.99', '10er Pack', '#e3eeee', 'left-[9.08px] top-[10.89px] size-[148.848px]'],
    ['eecdf5f15884d45e', 'Salatgurke', '1 Stück', '1.16', 'mind. 300g', '#e7ecd7', 'left-[7.26px] top-[32.67px] w-[158.757px] h-[96.207px]'],
  ]
  return <>
    <div className="min-h-0 flex-1 overflow-y-auto overscroll-y-contain [scrollbar-width:none]">
    <div className="mx-auto max-w-2xl pb-6">
    <header className="flex items-center justify-between px-4">
      <h1 tabIndex={-1}><button type="button" onClick={onPlanner} className={`${medium} flex min-h-11 cursor-pointer items-center gap-1.5 tracking-[-0.18px] text-[#3f7326]`}>Lieferzeit wählen <Art file="d25ac1a92d780f6f.svg" /></button></h1>
      <div className="flex items-center gap-2"><span className="relative h-7 w-10 rounded-[7px] bg-[#295813] px-1 pt-[10px] text-[10px] text-white"><Art file="b64fa291cba68322.svg" className="absolute top-1 left-1" />Family</span><span className="grid size-11 place-items-center"><Art file="bd73dc1a89ef37c3.svg" className="size-6" /></span></div>
    </header>
    <div className="flex snap-x gap-1 overflow-x-auto px-2 pt-2 [scrollbar-width:none]">
      {featured.map(([image, note, heading], index) => <article key={image} className="relative h-[380px] w-[calc(100%-24px)] max-w-[480px] shrink-0 snap-center overflow-hidden rounded-xl bg-[#e0e4f1]">
        {index === 1 ? <button type="button" onClick={onOrders} className="absolute inset-0 cursor-pointer text-left"><Hero image={image} note={note} heading={heading} second /></button> : <Hero image={image} note={note} heading={heading} />}
      </article>)}
    </div>
    <h2 className={`${semibold} px-4 pt-4 pb-2 text-[18px] tracking-[-0.26px]`}>Oft gekauft ›</h2>
    <ProductStrip label="Oft gekauft" className="gap-1 px-2 pb-2">
      {frequent.map(([file, name, detail, price, size, color, crop, oldPrice]) => <article key={file} className="w-[167px] shrink-0">
        <ProductTile file={file} color={color} crop={`${crop} object-cover`} />
        <ProductInfo detail={detail} name={name} price={price} oldPrice={oldPrice} size={size} />
      </article>)}
    </ProductStrip>
    <h2 className={`${semibold} px-4 pt-2 pb-2 text-[18px] tracking-[-0.26px]`}>
      <button type="button" className="cursor-pointer" onClick={onOrders}>Aus deinem Warenkorb ›</button>
    </h2>
    <ProductStrip label="Aus deinem Warenkorb" className="gap-1 px-2">
      {basket.filter(([, name]) => !frequent.some(([, title]) => title === name)).map(([file, name, price, size, color, , oldPrice]) =>
        <article key={name} className="w-[167px] shrink-0">
          <ProductTile file={file} color={color} crop="inset-0 size-full object-contain p-2" />
          <ProductInfo detail={size} name={name} price={price} oldPrice={oldPrice} />
        </article>
      )}
    </ProductStrip>
    </div>
    </div>
    <Footer screen="discover" onPage={(target) => { if (target === 'orders') onOrders() }} scenario={scenario} />
  </>
}

function Hero({ image, note, heading, second = false }: { image: string; note: string; heading: string; second?: boolean }) {
  return <>
    <Art file={`${image}.png`} className={second ? 'absolute -top-4 -left-[19px] h-[507px] w-[516px] max-w-none object-cover' : 'absolute inset-0 size-full object-cover'} />
    <div className="relative flex flex-col gap-[5px] bg-gradient-to-b from-[#e0e4f1] to-transparent p-4">
      <p className="leading-[normal] tracking-[-0.18px]">{note}</p>
      <h2 className={`${semibold} text-[25px] leading-[28.1px] tracking-[-0.5px]`}>{heading}</h2>
    </div>
  </>
}

function Orders({ scenario, selection, onBasket, onPlanner, onPage }: { scenario: number; selection: string; onBasket: () => void; onPlanner: () => void; onPage: (screen: Screen) => void }) {
  return <>
    <div className="mx-auto min-h-0 w-full max-w-2xl flex-1 overflow-y-auto overscroll-y-contain pb-6 [scrollbar-width:none]">
      <header className="flex h-[54px] items-center justify-between pt-2.5 pr-4 pb-3 pl-7">
        <h1 tabIndex={-1} className={`${semibold} pt-0.5 text-[24px] leading-[normal] tracking-[-0.45px]`}>Bestellungen</h1>
        <span className="grid h-full w-11 place-items-center"><Art file="8b51b5ba606e8e23.svg" className="size-6" /></span>
      </header>
      <article className={`${panel} mx-3 mt-2.5 overflow-hidden rounded-[32px] py-5 shadow-[0_3px_40px_#33333312]`}>
        <button type="button" onClick={onBasket} className="block w-full cursor-pointer px-6 pb-3.5 text-left">
          <h2 className={`${semibold} text-[18px] leading-[normal] tracking-[-0.26px]`}>Warenkorb <span className="[font-family:'Inter:Regular',sans-serif] text-sm font-normal">(34)</span></h2>
          <p className="text-sm text-[#5b534e]">{selection || 'Keine Lieferzeit gewählt'}</p>
        </button>
        <ProductStrip label="Produkte im Warenkorb" className="gap-2 px-5">
          {overviewImages.map(([file, color, crop]) => <ProductTile key={file} file={file} color={color} crop={crop} small />)}
        </ProductStrip>
        <div className="mt-5 px-5 pb-1"><button type="button" onClick={onPlanner} className={`${green} rounded-xl text-sm`}>Lieferzeit wählen</button></div>
      </article>
      <div className={`${panel} mx-4 mt-[18px] flex min-h-[94px] items-center justify-between gap-2 rounded-[32px] p-5 shadow-[0_3px_48px_#33333312]`}>
        <p className={`${semibold} tracking-[-0.18px]`}>Neuer Warenkorb</p>
        <span className="flex shrink-0 items-center">
          <Art file="0f56d778e26af25f.png" className="size-10 translate-y-0.5 -rotate-5 rounded-md bg-[#e3eeee] object-cover" />
          <Art file="9af3836b8d2a974a.png" className="-ml-1 size-12 rotate-5 rounded-md bg-[#e7ecd7] object-cover ring-[1.5px] ring-white" />
          <span className="ml-3 grid size-7 place-items-center rounded-full bg-[#f8f5f2] p-1.5"><Art file="e1ab9e005009b916.svg" /></span>
        </span>
      </div>
    </div>
    <Footer screen="orders" onPage={onPage} scenario={scenario} />
  </>
}

function Basket({ scenario, onPlanner, onPage }: { scenario: number; onPlanner: () => void; onPage: (screen: Screen) => void }) {
  const summary = orderSummary(0)
  return <>
    <div className="mx-auto min-h-0 w-full max-w-2xl flex-1 overflow-y-auto overscroll-y-contain [scrollbar-width:none]">
      <header className="sticky top-0 z-10 flex items-center justify-between bg-white px-4 pt-1 pb-2">
        <button type="button" aria-label="Zurück zu Bestellungen" onClick={() => onPage('orders')} className="grid size-10 cursor-pointer place-items-center"><Art file="e64f3fd99858b432.svg" className="size-6" fallback="←" /></button>
        <span className="grid size-10 place-items-center"><Art file="30bb7a4d616ab975.svg" className="size-6" /></span>
      </header>
      <h1 tabIndex={-1} className={`${semibold} px-3 pt-6 pb-4 text-[20px] leading-[25px] tracking-[-0.33px]`}>Im Warenkorb</h1>
      <ul className="px-2">
        {basket.map(([file, name, price, size, color, , oldPrice], index) => <li key={name} className="flex items-center gap-2 border-b border-[#f8f5f2] py-2.5">
          <div className="relative size-[92px] shrink-0 overflow-hidden rounded-xl" style={{ backgroundColor: color }}>
            <Art file={`${file}.png`} className={`size-full ${index < 4 || index === 6 || index === 11 ? 'object-cover' : 'object-contain p-2'}`} />
            <span className={`${semibold} absolute bottom-1 left-1 grid size-7 place-items-center rounded-lg bg-white`}>{index === 14 ? 2 : 1}</span>
          </div>
          <div className="flex flex-col gap-0.5 text-sm"><p className={semibold}>{name} ›</p><p className={oldPrice ? 'text-[#b40117]' : undefined}>{price} {oldPrice && <del className="text-xs text-[#5b534e]">{oldPrice}</del>}</p><p className="text-xs text-[#5b534e]">{size}</p></div>
        </li>)}
      </ul>
      <dl className="space-y-2 px-4 pt-4 pb-6 text-sm">
        {([['Rabatt', summary.discount], ['Lieferung', summary.delivery], ['Gesamt', summary.total]] as const).map(([label, value]) => <div key={label} className="flex justify-between"><dt>{label}</dt><dd>{value}</dd></div>)}
      </dl>
    </div>
    <div className="shrink-0">
      <div className="mx-auto w-full max-w-2xl bg-white/95 px-3 pt-2 pb-4">
        <button type="button" onClick={onPlanner} className={`${green} min-h-[51px]`}>{scenario === 1 ? 'Wähle deine Lieferzeit' : 'Wähle dein Zeitfenster'}</button>
      </div>
      <Footer screen="basket" onPage={onPage} scenario={scenario} />
    </div>
  </>
}

function DeliveryDetail({ scenario, selection, onPage }: {
  scenario: number; selection: DeliverySlot; onPage: (screen: Screen) => void
}) {
  const { weekday, date, time } = selection
  const summary = orderSummary(selection.feeCents)
  return <div className="relative mx-auto flex min-h-0 w-full max-w-2xl flex-1 flex-col motion-safe:animate-[planner-dissolve_300ms_ease-out]">
    <header className="flex shrink-0 items-center justify-between px-4 pt-1 pb-2">
      <span className="grid size-10 place-items-center"><Art file="e64f3fd99858b432.svg" className="size-6" /></span>
      <h1 tabIndex={-1} aria-label={`${weekday}, ${date}, ${time}`} className="flex flex-col items-center gap-px leading-[normal] outline-none">
        <span className={`${semibold} text-[18px] tracking-[-0.26px]`}>{weekday}</span>
        <span className={`${medium} flex items-center gap-1 text-[14px] tracking-[-0.09px] text-[#787570]`}>
          {date}<span aria-hidden="true" className="size-[3px] rounded-full bg-[#c9c6c3]" />{time}
        </span>
      </h1>
      <span className="grid size-10 place-items-center"><Art file="30bb7a4d616ab975.svg" className="size-6" /></span>
    </header>
    <section aria-labelledby="basket-title" tabIndex={0} className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-20 [scrollbar-width:none]">
      <h2 id="basket-title" className="px-3 pt-6 pb-4 [font-family:'Plus_Jakarta_Sans:Bold',sans-serif] text-[20px] leading-[25px] font-bold tracking-[-0.18px]">Im Warenkorb</h2>
      <ul>
        {basket.map(([file, name, price, size, color, crop, oldPrice, strike], index) => (
          <li key={name} className={`relative flex items-center gap-2 px-2 pt-2 pb-[9px] after:absolute after:inset-x-4 after:bottom-0 after:h-px after:bg-[#f8f5f2] ${index < 4 ? 'min-h-[113px]' : ''}`}>
            <div className="relative size-[92px] shrink-0 overflow-hidden rounded-xl" style={{ backgroundColor: index === 14 ? '#f0e8dd' : color }}>
              <Art file={`${file}.png`} className={`absolute ${crop}`} />
              <span className="absolute bottom-1 left-1 grid size-7 place-items-center rounded-lg bg-white [font-family:'Inter:Bold',sans-serif] font-bold tracking-[-0.18px]">{index === 14 ? 2 : 1}</span>
            </div>
            <div className={`${medium} flex flex-col gap-0.5 text-[14px] leading-[normal] tracking-[-0.09px]`}>
              <p className={semibold}>{name} <span aria-hidden="true" className={medium}>›</span></p>
              <p className={`flex h-[22px] items-center gap-1 ${oldPrice ? 'text-[#b40117]' : ''}`}>
                {price}
                {oldPrice && <del className="relative text-[12px] tracking-[0.01px] text-black/40 no-underline">
                  {oldPrice}<Art file={`${strike}.svg`} className="absolute top-0 left-1/2 max-w-none -translate-x-1/2" />
                </del>}
              </p>
              {size.split(' · ').map(part => <p key={part} className="pt-px text-[12px] tracking-[0.01px] text-[#787570]">{part}</p>)}
            </div>
          </li>
        ))}
      </ul>
      <p className={`${medium} px-4 pt-3 pb-5 text-sm tracking-[-0.09px]`}>Produkte als <strong className="[font-family:'Inter:Bold',sans-serif] font-bold">eigenes Rezept</strong> speichern ›</p>
      <dl className="space-y-2 px-3 py-6 text-[14px] leading-[normal] tracking-[-0.09px] text-[#5b534e]">
        <div className="flex items-center justify-between">
          <dt className={`${medium} rounded-md bg-[#fbd92b] px-1 py-[2.5px] text-[12px] tracking-[0.01px] text-[#333]`}>Rabatt</dt><dd>{summary.discount}</dd>
        </div>
        <div className="flex justify-between"><dt>Lieferung</dt><dd className={medium}>{selection.sameDay ? sameDayPrice.format(selection.feeCents / 100) : summary.delivery}</dd></div>
        <div className={`${semibold} flex items-center justify-between bg-repeat-x pt-2 text-[16px] tracking-[-0.18px] text-[#333] bg-[url('/planner/44a5aa40d9df8455.svg')]`}>
          <dt>Gesamt</dt>
          <dd className="flex items-center gap-[3px]">
            <del className="relative grid h-5 w-[39px] place-items-center text-[14px] tracking-[-0.09px] text-[#333]/40 no-underline">
              {summary.original}<Art file="3f1627ab9e084bc5.svg" className="absolute inset-0" />
            </del>
            {summary.total}
          </dd>
        </div>
      </dl>
    </section>
    <div className="relative shrink-0">
      <div className="absolute inset-x-3 bottom-full mb-4">
        <button type="button" onClick={() => onPage('end')} className={`${green} relative min-h-[51px] tracking-[-0.18px]`}>
          Zur Kasse
          <span className="absolute top-1/2 right-2 -translate-y-1/2 rounded-lg bg-white/12 p-2 text-[14px] leading-[normal] tracking-[-0.09px]">{summary.total}</span>
        </button>
      </div>
      <Footer screen="detail" scenario={scenario} onPage={onPage} weekday={weekday} />
    </div>
  </div>
}

function PlannerSheet({ scenario, onClose, onConfirm, Picker }: {
  scenario: number; onClose: () => void; onConfirm: (selection: DeliverySlot) => void; Picker: ComponentType<PickerProps>;
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const isTimePicker = scenario === 2
  const [day, setDay] = useState(isTimePicker ? 1 : 0)
  const [slot, setSlot] = useState<number | null>(null)
  const [oneHour, setOneHour] = useState(false)
  const timeline = oneHour ? hourly : standard
  const [loading, setLoading] = useState(true)
  const dateLabel = days[day].replace('|', ', ')
  useEffect(() => {
    if (!loading) return
    // Simulate availability loading, restarting if another date is picked.
    const timer = window.setTimeout(() => setLoading(false), 900)
    return () => window.clearTimeout(timer)
  }, [loading, day])
  useEffect(() => {
    const sheet = dialog.current
    sheet?.showModal()
    // Keep the close handle's focus ring for keyboard navigation only.
    sheet?.focus({ preventScroll: true })
    return () => sheet?.close()
  }, [])
  const selected = slot === null ? null : timeline.slotAt(slot)

  function toggleDuration() {
    if (!selected) return
    const next = oneHour ? standard : hourly
    setSlot(next.nearestStart(selected))
    setOneHour(!oneHour)
  }

  function confirm(time: string, feeCents: number) {
    const [shortDay, date] = days[day].split('|')
    onConfirm({ weekday: weekdays[shortDay], date, time, feeCents, sameDay: day === 0 })
  }

  const slotButton = (label: string, feeCents: number, className = '') => <button key={label} type="button" className={`${panel} ${medium} flex min-h-[68px] w-full cursor-pointer items-center gap-4 rounded-2xl px-[19px] text-left tracking-[-0.18px] hover:bg-[#fcfaf9] ${className}`} onClick={() => confirm(label, feeCents)}>
    {day === 0 && <span aria-hidden="true" className="size-6 shrink-0 rounded-full border-2 border-[#c9c6c3]" />}
    <span className="flex-1">{label}</span>
    {feeCents > 0 && <span className={`${medium} flex shrink-0 items-center gap-2.5 rounded bg-[#f8f5f2] px-1.5 py-0.5 text-xs leading-[normal] tracking-normal text-[#5b534e]`}>
      {day === 0 ? <><Art file="019d6f12ce3f72df.svg" />{sameDayPrice.format(feeCents / 100)}</> : feeLabel(feeCents)}
    </span>}
  </button>
  return <dialog
    ref={dialog}
    aria-labelledby="planner-title"
    onCancel={(event) => { event.preventDefault(); onClose() }}
    onClick={(event) => { if (event.target === event.currentTarget) onClose() }}
    className={`fixed inset-x-0 top-auto bottom-0 m-0 mx-auto max-h-none w-full max-w-xl overflow-hidden rounded-t-[32px] bg-white p-0 text-[#333] outline-none backdrop:bg-black/35 ${isTimePicker ? 'h-[calc(100dvh-max(24px,env(safe-area-inset-top)))]' : 'h-[calc(100dvh-max(48px,env(safe-area-inset-top)))]'}`}
  >
    <div className="flex h-full flex-col">
      <button type="button" aria-label="Lieferzeit-Auswahl schließen" onClick={onClose} className={`group flex w-full shrink-0 cursor-pointer items-start justify-center pt-2 focus-visible:outline-none ${isTimePicker ? 'h-8' : 'h-9'}`}>
        <span className="h-1 w-12 rounded-full bg-[#c9c6c3] group-focus-visible:outline-2 group-focus-visible:outline-offset-2" />
      </button>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-y-contain [scrollbar-width:none]">
        <div aria-label="Liefertag" role="group" className="flex gap-1.5 overflow-x-auto px-4 [scrollbar-width:none]">
          {days.map((label, index) => {
            if (isTimePicker && index === 0) return null
            const [weekday, date] = label.split('|')
            return <button type="button" aria-pressed={day === index} key={label} onClick={(event) => {
              if (index === day) return
              event.currentTarget.scrollIntoView({ inline: 'nearest', block: 'nearest', behavior: 'smooth' })
              setLoading(true)
              setDay(index)
              setSlot(null)
            }} className={`flex h-14 w-16 shrink-0 cursor-pointer flex-col items-center justify-center rounded-2xl border leading-[normal] ${day === index ? 'border-[#333] bg-[#333] text-white' : 'border-[#33333324] bg-white text-[#333]'}`}>
              <span className={`${semibold} text-[14px] tracking-[-0.09px]`}>{weekday}</span>
              <span className={`${medium} text-[12px] ${day === index ? '' : 'text-[#5b534e]'}`}>{date}</span>
            </button>
          })}
        </div>
        <div className={`mx-auto h-0 w-[312px] max-w-[calc(100%-3rem)] shrink-0 ${isTimePicker ? 'mt-5' : 'mt-6'}`}>
          <Art file="a5d2ad5a0c8be2d9.svg" className="-translate-y-px" />
        </div>
        <span role="status" className="sr-only">{loading ? 'Lade Lieferzeiten' : 'Lieferzeiten'} für {dateLabel}</span>
        {/* Allow the day strip to scroll out even when all slots fit on screen. */}
        <div key={day} aria-busy={loading} className="min-h-full">
          <header className={`px-4 text-center ${day === 0 ? 'py-6' : 'py-5'}`}>
            <h2 id="planner-title" className={`${semibold} text-[20px] leading-6 tracking-[-0.33px]`}>
              {isTimePicker ? 'Wähle dein Zeitfenster' : 'Wähle deine Lieferzeit'}
            </h2>
            <p className={`mt-1 text-sm leading-[19px] tracking-[-0.09px] ${isTimePicker ? 'text-[#787570]' : 'pb-1 text-[#5b534e]'}`}>
              {isTimePicker ? 'Am Vortag erhältst du ein 20-Min-Zeitfenster' : 'Am Vortag erhältst du ein 20-Minuten-Zeitfenster'}
            </p>
          </header>
          {loading ? <div aria-hidden="true" className="slot-previews relative mx-6 space-y-3 overflow-hidden">
            {[0, 1, 2].map(index => <div key={index} className={`rounded-[20px] bg-[#f0f0f0] ${isTimePicker ? 'h-[60px]' : 'h-16'}`} />)}
          </div> : isTimePicker ? <div className="px-4 pb-4 motion-safe:animate-[planner-dissolve_140ms_ease-out] min-[360px]:px-6">
            <Picker key={timeline.hours} timeline={timeline} value={slot} onChange={setSlot} />
            {selected && <button
              type="button"
              role="switch"
              aria-checked={oneHour}
              onClick={toggleDuration}
              className={`${medium} mt-3 flex min-h-[42px] w-full cursor-pointer items-center gap-4 rounded-[20px] py-1.5 pr-2 pl-0.5 text-left leading-[normal]`}
            >
              <span aria-hidden="true" className={`relative h-[30px] w-[54px] shrink-0 rounded-full transition-colors duration-200 ${oneHour ? 'bg-[#308807]' : 'bg-[#33333314]'}`}>
                <span className={`absolute top-[3px] left-[3px] grid size-6 place-items-center rounded-full bg-white shadow-[0_3px_6px_#2727271a] transition-transform duration-200 ease-out ${oneHour ? 'translate-x-full' : ''}`}>
                  {!oneHour && <Art file="/assets/7c84155a4caf5619.svg" className="-rotate-45" />}
                </span>
              </span>
              <span className="flex min-w-0 flex-1 items-center gap-2">
                <span className="text-[14px] tracking-[-0.09px] text-[#5b534e]">Zeitfenster von 1 Stunde</span>
                <span className="ml-auto shrink-0 pt-px text-right text-[12px] tracking-[0.01px] whitespace-nowrap text-[#787570]">{feeLabel(hourlyFeeCents)}</span>
              </span>
            </button>}
          </div> : day === 0 ? <div className="flex flex-col gap-6 px-4 pb-6 motion-safe:animate-[planner-dissolve_140ms_ease-out]">
            <div className={`${panel} flex min-h-[60px] items-center gap-2 rounded-xl px-[11px] text-sm tracking-[-0.09px]`}>
              <span aria-hidden="true" className="relative grid size-7 place-items-center rounded-full bg-[#f8f5f2]"><Art file="37b47de7378240c3.svg" className="absolute top-1 right-1" /><Art file="305156ec10146a28.svg" /></span>
              Neu: Lieferung am selben Tag
            </div>
            <div className="flex flex-col gap-1.5">
              {sameDaySlots.map(({ time, feeCents }) => slotButton(time, feeCents))}
            </div>
          </div> : <div className="flex flex-col gap-3 px-4 pb-6 motion-safe:animate-[planner-dissolve_140ms_ease-out]">
            <section className="flex flex-col gap-2 rounded-3xl bg-[#f8f5f2] px-3 pt-2 pb-3">
              <div className="flex items-end gap-3 pr-2">
                <h3 className={`${medium} flex-1 px-2 pb-1 text-sm leading-[17px] tracking-[-0.09px] text-[#5b534e]`}>Gemeinsam schlau planen</h3>
                <div className="h-[50px] w-[81.25px] shrink-0 overflow-hidden">
                  <Art file="8109c38180dab36e.png" className="h-full w-[80.38px] -translate-x-[0.255px] object-cover" />
                </div>
              </div>
              {sharedSlots.map((slot) => <div key={slot}>{slotButton(slot, 0, 'rounded-xl shadow-[0_2px_16px_#00000008]')}</div>)}
            </section>
            <section className="flex flex-col gap-2 p-2">
              <h3 className={`${medium} px-2 pt-4 pb-1 text-sm leading-[17px] tracking-[-0.09px] text-[#5b534e]`}>Alle Zeitfenster</h3>
              {fixedSlots.map(([slot, cost], index) => <div key={`${slot}-${index}`}>{slotButton(slot, cost, 'shadow-[0_2px_16px_#00000008]')}</div>)}
            </section>
          </div>}
        </div>
      </div>
      {isTimePicker && <div className={`shrink-0 px-4 pt-6 ${indicatorInset}`}>
        <button type="button" disabled={loading} className={`${green} mb-2 min-h-[51px] disabled:cursor-wait disabled:opacity-50`} onClick={() => selected ? confirm(`${selected.start} - ${selected.end}`, oneHour ? hourlyFeeCents : 0) : setSlot(timeline.periods[0].initial)}>Wähle Zeitfenster</button>
      </div>}
    </div>
  </dialog>
}

export function DeliveryPlanner({ Picker }: { Picker: ComponentType<PickerProps> }) {
  const [screen, setScreen] = useState<Screen>('start')
  const [scenario, setScenario] = useState(1)
  const [sheet, setSheet] = useState(false)
  const [selection, setSelection] = useState<DeliverySlot | null>(null)
  const app = useRef<HTMLDivElement>(null)
  useEffect(() => {
    window.scrollTo(0, 0)
    app.current?.querySelector('h1')?.focus({ preventScroll: true })
  }, [screen])

  function choose(next: number) {
    setSheet(false)
    setSelection(null)
    if (!next) { setScreen('start'); return }
    setScenario(next)
    setScreen('discover')
  }

  function open() {
    setSheet(true)
  }

  return <div ref={app} lang="de" className="[font-family:'Inter:Regular',sans-serif] text-[#333]">
    {screen === 'start' || screen === 'end' ? <Welcome key={screen} ended={screen === 'end'} onChoose={choose} back={() => setScreen('detail')} /> :
      <main className="fixed inset-x-0 top-0 flex h-dvh flex-col overflow-hidden bg-white pt-[env(safe-area-inset-top,0px)]">
        {screen === 'detail' && selection ? <DeliveryDetail scenario={scenario} selection={selection} onPage={setScreen} />
          : screen === 'discover' ? <Discover scenario={scenario} onOrders={() => setScreen('orders')} onPlanner={open} /> : screen === 'orders'
          ? <Orders scenario={scenario} selection={selection ? `${selection.weekday} ${selection.date} · ${selection.time}` : ''} onBasket={() => setScreen(selection ? 'detail' : 'basket')} onPlanner={open} onPage={setScreen} />
          : <Basket scenario={scenario} onPlanner={open} onPage={setScreen} />}
      </main>}
    {sheet && <PlannerSheet scenario={scenario} onClose={() => setSheet(false)} onConfirm={(next) => {
      setSelection(next)
      setSheet(false)
      setScreen('detail')
    }} Picker={Picker} />}
  </div>
}
