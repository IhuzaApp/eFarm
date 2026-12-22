/**
 * Fills the marketplace with sample sellers, listings and animals across Rwanda, so a new visitor sees a busy, believable site.
 * Everything here is made up. The sellers are not people who can sign in: their accounts have no password and an email at
 * sample.example, so nothing can be sent to them. Every listing is either already sold (or sold out) or a pre-order that
 * nobody can pay for, because the sellers never answer. Prices are realistic for Rwanda, in RWF.
 *
 *   npm run seed:demo                add the sample data (safe to run again, it skips what is already there)
 *   npm run seed:demo -- --remove    take all of it away again
 */
const endpoint = process.env.HASURA_GRAPHQL_ENDPOINT;
const adminSecret = process.env.HASURA_GRAPHQL_ADMIN_SECRET;
if (!endpoint || !adminSecret) throw new Error("Set HASURA_GRAPHQL_ENDPOINT and HASURA_GRAPHQL_ADMIN_SECRET in .env first.");

const gql = async <T,>(query: string, variables: Record<string, unknown> = {}): Promise<T> => {
  const res = await fetch(endpoint, { method: "POST", headers: { "content-type": "application/json", "x-hasura-admin-secret": adminSecret }, body: JSON.stringify({ query, variables }) });
  const json = (await res.json()) as { data?: T; errors?: { message: string }[] };
  if (json.errors?.length) throw new Error(json.errors[0].message);
  return json.data as T;
};

const DEMO_EMAIL = /^demo\..+@sample\.example$/;
const day = 86_400_000;
const daysAgo = (n: number) => new Date(Date.now() - n * day);
const isoDate = (d: Date) => d.toISOString().slice(0, 10);
const daysAhead = (n: number) => isoDate(new Date(Date.now() + n * day));

/* ---------- Take it all away ---------- */

if (process.argv.includes("--remove")) {
  const demo = await gql<{ users: { id: string; sellers: { id: string }[] }[] }>(`{ users(where: { email: { _like: "demo.%@sample.example" } }) { id sellers { id } } }`);
  const sellerIds = demo.users.flatMap((u) => u.sellers.map((s) => s.id));
  if (sellerIds.length) {
    const busy = await gql<{ orders: { order_number: string; status: string }[] }>(
      `query($s: [uuid!]!) { orders(where: { seller_id: { _in: $s }, status: { _nin: ["requested", "cancelled", "declined", "expired"] } }) { order_number status } }`,
      { s: sellerIds },
    );
    if (busy.orders.length) throw new Error(`Not removed: these orders already moved past a request: ${busy.orders.map((o) => `${o.order_number} (${o.status})`).join(", ")}. Resolve them first.`);
    await gql(`mutation($s: [uuid!]!) { delete_orders(where: { seller_id: { _in: $s } }) { affected_rows } }`, { s: sellerIds });
    await gql(`mutation($s: [uuid!]!) { delete_listings(where: { seller_id: { _in: $s } }) { affected_rows } }`, { s: sellerIds });
    await gql(`mutation($s: [uuid!]!) { delete_animals(where: { owner_seller_id: { _in: $s } }) { affected_rows } }`, { s: sellerIds });
    await gql(`mutation($s: [uuid!]!) { delete_sellers(where: { id: { _in: $s } }) { affected_rows } }`, { s: sellerIds });
  }
  const gone = await gql<{ delete_users: { affected_rows: number } }>(`mutation { delete_users(where: { email: { _like: "demo.%@sample.example" } }) { affected_rows } }`);
  console.log(`Removed ${sellerIds.length} sample sellers and their listings and animals (${gone.delete_users.affected_rows} sample accounts).`);
  process.exit(0);
}

/* ---------- What to add ---------- */

type Kind = "individual" | "breeder" | "farm" | "rescue";
interface Seller { slug: string; owner: string; name: string; kind: Kind; region: string; district: string; city: string; about: string; rating: number; reviews: number; since: number }

const sellers: Seller[] = [
  { slug: "kigali-kennel", owner: "Eric Niyonzima", name: "Kigali Kennel Club", kind: "breeder", region: "Kigali", district: "Gasabo", city: "Kigali", about: "Family-run breeder of German Shepherds, Rottweilers and Labradors in Kibagabaga. Puppies are vaccinated, dewormed and microchipped before they go home.", rating: 4.8, reviews: 46, since: 210 },
  { slug: "remera-rescue", owner: "Diane Ingabire", name: "Remera Pet Rescue", kind: "rescue", region: "Kigali", district: "Gasabo", city: "Kigali", about: "A small shelter in Remera that rehomes stray dogs and cats. Every animal is checked by a vet, vaccinated and neutered before adoption.", rating: 4.9, reviews: 31, since: 160 },
  { slug: "kicukiro-pethouse", owner: "Claudine Mukamana", name: "Kicukiro Cat House", kind: "breeder", region: "Kigali", district: "Kicukiro", city: "Kigali", about: "Persian and Siamese kittens raised at home in Gikondo with daily vet-approved care. Vaccinated, dewormed and litter-trained before they go.", rating: 4.6, reviews: 22, since: 130 },
  { slug: "musanze-highland", owner: "Patrick Nsengiyumva", name: "Musanze Highland Farm", kind: "farm", region: "Northern Province", district: "Musanze", city: "Musanze", about: "Mixed dairy and sheep farm below the Virunga volcanoes. Cows, Dorper sheep and Ankole calves, with milk and weight records.", rating: 4.7, reviews: 58, since: 300 },
  { slug: "nyagatare-dairy", owner: "Emmanuel Ndayisaba", name: "Nyagatare Dairy Cooperative", kind: "farm", region: "Eastern Province", district: "Nyagatare", city: "Nyagatare", about: "A cooperative of 40 dairy farmers selling Friesian and Jersey cross heifers and calves from tested herds.", rating: 4.8, reviews: 73, since: 340 },
  { slug: "rubavu-hatchery", owner: "Grace Uwase", name: "Rubavu Lakeside Hatchery", kind: "farm", region: "Western Province", district: "Rubavu", city: "Gisenyi", about: "Hatchery near Lake Kivu producing day-old chicks and ducklings every week, with tilapia fingerlings from our own ponds.", rating: 4.6, reviews: 39, since: 250 },
  { slug: "huye-poultry", owner: "Olivier Mugisha", name: "Huye Poultry Hub", kind: "farm", region: "Southern Province", district: "Huye", city: "Huye", about: "Kuroiler and ISA Brown specialists. Vaccinated chicks and point-of-lay pullets with delivery across the Southern Province.", rating: 4.5, reviews: 44, since: 280 },
  { slug: "rwamagana-piggery", owner: "Jean Claude Habimana", name: "Rwamagana Piggery", kind: "farm", region: "Eastern Province", district: "Rwamagana", city: "Rwamagana", about: "Landrace and Large White pigs on a clean, closed farm. Weaners are dewormed and iron-injected.", rating: 4.4, reviews: 27, since: 190 },
  { slug: "kayonza-goats", owner: "Solange Mukeshimana", name: "Kayonza Goat & Sheep Breeders", kind: "farm", region: "Eastern Province", district: "Kayonza", city: "Kayonza", about: "Galla and Boer goats and local sheep, raised on open pasture and sold with health cards.", rating: 4.7, reviews: 35, since: 230 },
  { slug: "bugesera-tilapia", owner: "Innocent Hakizimana", name: "Bugesera Tilapia Farm", kind: "farm", region: "Eastern Province", district: "Bugesera", city: "Nyamata", about: "Tilapia and catfish fingerlings from certified brood stock, packed in oxygen bags for same-day delivery.", rating: 4.6, reviews: 29, since: 170 },
  { slug: "karongi-smallstock", owner: "Aline Uwimana", name: "Karongi Small Stock", kind: "individual", region: "Western Province", district: "Karongi", city: "Kibuye", about: "Rabbits, guinea pigs, turkeys and ducks raised by a family above Lake Kivu.", rating: 4.5, reviews: 18, since: 120 },
];

type Cat = "dogs" | "cats" | "small-pets" | "chickens" | "goats" | "cows" | "sheep" | "pigs" | "ducks" | "fish" | "other";
interface Vax { name: string; weeksAgo: number; nextInWeeks?: number; vet: string; clinic: string }
interface Listing {
  seller: string; cat: Cat; title: string; breed: string; about: string; age?: string; gender?: "male" | "female";
  state: "sold" | "soldout" | "preorder"; purpose?: "sale" | "adoption"; price: number; listedDaysAgo: number;
  // sold-out batches
  minOrder?: number; sold?: number;
  // pre-orders
  expected?: { kind: "hatch" | "birth"; inDays: number; latestInDays?: number; quantity: number; taken: number; deposit?: number; confirmed?: boolean };
  // animal record
  tag?: "Microchip" | "Ear tag" | "Batch ID"; vaccines?: Vax[]; useCase?: string; health?: "excellent" | "good";
  rating?: number; reviews?: number; delivery?: { fee: number; areas: string[]; days: number };
}

const vet = (clinic: string, name: string) => ({ vet: name, clinic });
const KV = vet("Kigali Vet Care, Kimironko", "Dr. Alice Uwera");
const HV = vet("Huye Animal Health Centre", "Dr. Jean Pierre Mugabo");
const MV = vet("Musanze District Vet Office", "Dr. Theogene Rukundo");
const NV = vet("Nyagatare Livestock Clinic", "Dr. Samuel Kagame");
const RV = vet("Rubavu Aquatic & Poultry Clinic", "Dr. Marie Louise Mukandayisenga");

const listings: Listing[] = [
  /* Dogs, sold */
  { seller: "kigali-kennel", cat: "dogs", title: "Rex", breed: "German Shepherd", gender: "male", age: "3 months", state: "sold", price: 220000, listedDaysAgo: 19, tag: "Microchip", health: "excellent", rating: 4.9, reviews: 12, about: "Strong, alert puppy from working-line parents. First two vaccinations done, dewormed, microchipped. Parents can be seen.", vaccines: [{ name: "DHPP (first dose)", weeksAgo: 6, nextInWeeks: 2, ...KV }, { name: "DHPP (second dose)", weeksAgo: 3, nextInWeeks: 9, ...KV }, { name: "Deworming", weeksAgo: 2, ...KV }], delivery: { fee: 8000, areas: ["Kigali"], days: 1 } },
  { seller: "kigali-kennel", cat: "dogs", title: "Bella", breed: "German Shepherd", gender: "female", age: "3 months", state: "sold", price: 220000, listedDaysAgo: 18, tag: "Microchip", health: "excellent", rating: 4.8, reviews: 9, about: "Calm and playful female, good with children. Vaccinated, dewormed and microchipped.", vaccines: [{ name: "DHPP (first dose)", weeksAgo: 6, nextInWeeks: 2, ...KV }, { name: "DHPP (second dose)", weeksAgo: 3, nextInWeeks: 9, ...KV }], delivery: { fee: 8000, areas: ["Kigali"], days: 1 } },
  { seller: "kigali-kennel", cat: "dogs", title: "Duke", breed: "Boerboel", gender: "male", age: "3 months", state: "sold", price: 350000, listedDaysAgo: 24, tag: "Microchip", health: "excellent", rating: 5, reviews: 6, about: "Heavy-boned Boerboel puppy from a champion-line sire. A guard dog that stays gentle with the family.", vaccines: [{ name: "DHPP (first dose)", weeksAgo: 7, nextInWeeks: 2, ...KV }, { name: "Rabies", weeksAgo: 2, nextInWeeks: 50, ...KV }] },
  { seller: "kigali-kennel", cat: "dogs", title: "Simba", breed: "Rottweiler", gender: "male", age: "4 months", state: "sold", price: 280000, listedDaysAgo: 27, tag: "Microchip", health: "excellent", rating: 4.7, reviews: 8, about: "Confident Rottweiler pup, vaccinated and house-trained basics started. Comes with a vaccination card.", vaccines: [{ name: "DHPP (full course)", weeksAgo: 5, nextInWeeks: 47, ...KV }, { name: "Rabies", weeksAgo: 4, nextInWeeks: 48, ...KV }] },
  { seller: "kigali-kennel", cat: "dogs", title: "Luna", breed: "Labrador Retriever", gender: "female", age: "2 months", state: "sold", price: 150000, listedDaysAgo: 14, tag: "Microchip", health: "good", rating: 4.8, reviews: 14, about: "Friendly golden Labrador, great family dog. First vaccination and deworming done.", vaccines: [{ name: "DHPP (first dose)", weeksAgo: 2, nextInWeeks: 2, ...KV }, { name: "Deworming", weeksAgo: 2, ...KV }] },
  { seller: "remera-rescue", cat: "dogs", title: "Kato", breed: "Mixed breed", gender: "male", age: "6 months", state: "sold", purpose: "adoption", price: 15000, listedDaysAgo: 21, tag: "Microchip", health: "good", rating: 5, reviews: 5, about: "Rescued as a puppy, now healthy, neutered and full of energy. Adoption fee covers his vaccinations and neutering.", vaccines: [{ name: "DHPP (full course)", weeksAgo: 10, nextInWeeks: 42, ...KV }, { name: "Rabies", weeksAgo: 8, nextInWeeks: 44, ...KV }] },
  { seller: "remera-rescue", cat: "dogs", title: "Zuri", breed: "Mixed breed", gender: "female", age: "1 year", state: "sold", purpose: "adoption", price: 20000, listedDaysAgo: 12, tag: "Microchip", health: "good", rating: 5, reviews: 4, about: "Gentle, house-trained female found near Nyabugogo. Spayed, vaccinated and good with other dogs.", vaccines: [{ name: "Rabies", weeksAgo: 12, nextInWeeks: 40, ...KV }, { name: "DHPP booster", weeksAgo: 12, nextInWeeks: 40, ...KV }] },
  /* Cats */
  { seller: "remera-rescue", cat: "cats", title: "Mimi", breed: "Local shorthair", gender: "female", age: "4 months", state: "sold", purpose: "adoption", price: 10000, listedDaysAgo: 16, tag: "Microchip", health: "good", rating: 5, reviews: 7, about: "Affectionate kitten, litter-trained, vaccinated and dewormed. Looking for a loving home.", vaccines: [{ name: "FVRCP (first dose)", weeksAgo: 5, nextInWeeks: 3, ...KV }, { name: "Deworming", weeksAgo: 4, ...KV }] },
  { seller: "kicukiro-pethouse", cat: "cats", title: "Princess", breed: "Persian", gender: "female", age: "5 months", state: "sold", price: 180000, listedDaysAgo: 22, tag: "Microchip", health: "excellent", rating: 4.9, reviews: 10, about: "Doll-faced white Persian with a calm nature. Vaccinated, dewormed, comes with a grooming guide.", vaccines: [{ name: "FVRCP (full course)", weeksAgo: 6, nextInWeeks: 46, ...KV }, { name: "Rabies", weeksAgo: 4, nextInWeeks: 48, ...KV }] },
  { seller: "kicukiro-pethouse", cat: "cats", title: "Cleo", breed: "Siamese", gender: "female", age: "3 months", state: "sold", price: 110000, listedDaysAgo: 11, tag: "Microchip", health: "good", rating: 4.7, reviews: 6, about: "Blue-eyed Siamese kitten, very talkative and social. First vaccinations completed.", vaccines: [{ name: "FVRCP (first dose)", weeksAgo: 3, nextInWeeks: 1, ...KV }] },
  /* Small pets */
  { seller: "karongi-smallstock", cat: "small-pets", title: "New Zealand White rabbit", breed: "New Zealand White", gender: "female", age: "4 months", state: "sold", price: 22000, listedDaysAgo: 17, health: "good", rating: 4.5, reviews: 6, about: "Docile white doe for meat or pets. Eats well and is used to handling." },
  { seller: "karongi-smallstock", cat: "small-pets", title: "Guinea pig pair", breed: "Abyssinian", gender: "female", age: "3 months", state: "sold", price: 14000, listedDaysAgo: 10, health: "good", rating: 4.6, reviews: 5, about: "Two friendly guinea pigs raised together. Easy to keep and good with children." },

  /* Sold-out batches */
  { seller: "huye-poultry", cat: "chickens", title: "Day-old Kuroiler chicks", breed: "Kuroiler", about: "Hardy dual-purpose chicks, vaccinated against Marek's and Newcastle at the hatchery. Sold in lots of 50 or more.", state: "soldout", price: 1200, minOrder: 50, sold: 1850, listedDaysAgo: 23, tag: "Batch ID", health: "excellent", rating: 4.5, reviews: 24, vaccines: [{ name: "Marek's disease", weeksAgo: 1, ...HV }, { name: "Newcastle disease (day 1)", weeksAgo: 1, ...HV }], delivery: { fee: 15000, areas: ["Huye", "Nyanza", "Muhanga", "Gisagara"], days: 1 } },
  { seller: "huye-poultry", cat: "chickens", title: "ISA Brown point-of-lay pullets", breed: "ISA Brown", about: "18-week-old pullets, fully vaccinated and ready to lay within two weeks. Produce about 300 eggs a year.", age: "18 weeks", state: "soldout", price: 7500, minOrder: 20, sold: 640, listedDaysAgo: 26, tag: "Batch ID", health: "excellent", rating: 4.6, reviews: 17, vaccines: [{ name: "Newcastle disease", weeksAgo: 4, nextInWeeks: 12, ...HV }, { name: "Gumboro (IBD)", weeksAgo: 12, ...HV }, { name: "Fowl pox", weeksAgo: 6, ...HV }], delivery: { fee: 20000, areas: ["Huye", "Nyanza", "Muhanga", "Kamonyi"], days: 2 } },
  { seller: "rubavu-hatchery", cat: "fish", title: "Tilapia fingerlings (3 cm)", breed: "Nile tilapia (monosex male)", about: "Hand-sexed male fingerlings, 3 cm, packed in oxygen bags. Fast growers for pond stocking.", state: "soldout", price: 60, minOrder: 500, sold: 25000, listedDaysAgo: 20, health: "excellent", rating: 4.6, reviews: 21, delivery: { fee: 10000, areas: ["Rubavu", "Rutsiro", "Nyabihu", "Karongi"], days: 1 } },
  { seller: "bugesera-tilapia", cat: "fish", title: "African catfish fingerlings", breed: "Clarias gariepinus", about: "Uniform 5 cm catfish fingerlings, graded and disease-free. Suitable for earthen and concrete ponds.", state: "soldout", price: 90, minOrder: 500, sold: 12000, listedDaysAgo: 15, health: "excellent", rating: 4.5, reviews: 13, delivery: { fee: 12000, areas: ["Bugesera", "Kigali", "Rwamagana"], days: 1 } },
  { seller: "rwamagana-piggery", cat: "pigs", title: "Weaner piglets, 8 weeks", breed: "Landrace x Large White", about: "Healthy weaners, dewormed and iron-injected. Sold in pairs. Visit the farm any day.", age: "8 weeks", state: "soldout", price: 55000, minOrder: 2, sold: 38, listedDaysAgo: 22, tag: "Batch ID", health: "good", rating: 4.4, reviews: 11, vaccines: [{ name: "Deworming", weeksAgo: 2, ...HV }, { name: "Iron injection", weeksAgo: 6, ...HV }], delivery: { fee: 25000, areas: ["Rwamagana", "Kayonza", "Gatsibo", "Kigali"], days: 2 } },
  { seller: "kayonza-goats", cat: "goats", title: "Galla goats, 6 to 8 months", breed: "Galla", about: "Strong, drought-tolerant Galla goats, vaccinated and dewormed. Good for meat and breeding.", age: "7 months", state: "soldout", price: 95000, minOrder: 1, sold: 24, listedDaysAgo: 25, tag: "Batch ID", health: "good", rating: 4.7, reviews: 15, vaccines: [{ name: "PPR vaccine", weeksAgo: 8, nextInWeeks: 44, ...NV }, { name: "Deworming", weeksAgo: 4, ...NV }], delivery: { fee: 30000, areas: ["Kayonza", "Rwamagana", "Kirehe", "Nyagatare"], days: 2 } },
  { seller: "musanze-highland", cat: "sheep", title: "Local sheep ewes", breed: "Local (Rwandan)", about: "Healthy local ewes, dewormed and drenched. Good mothers, suited to highland pasture.", age: "1 year", state: "soldout", price: 85000, minOrder: 1, sold: 18, listedDaysAgo: 28, tag: "Batch ID", health: "good", rating: 4.6, reviews: 9, vaccines: [{ name: "Deworming", weeksAgo: 3, ...MV }, { name: "Foot rot treatment", weeksAgo: 6, ...MV }] },
  { seller: "karongi-smallstock", cat: "ducks", title: "Muscovy ducklings", breed: "Muscovy", about: "Hardy ducklings that forage on their own. Good for eggs and meat.", age: "3 weeks", state: "soldout", price: 3500, minOrder: 6, sold: 210, listedDaysAgo: 18, health: "good", rating: 4.4, reviews: 7 },
  /* Individual farm animals, sold */
  { seller: "nyagatare-dairy", cat: "cows", title: "Inkumi, Friesian heifer in calf", breed: "Friesian", gender: "female", about: "Seven-month pregnant Friesian heifer from a high-yield dam (22 litres a day). Tested for brucellosis and TB.", age: "2.5 years", state: "sold", price: 1250000, listedDaysAgo: 29, tag: "Ear tag", useCase: "Dairy", health: "excellent", rating: 4.9, reviews: 7, vaccines: [{ name: "Foot and mouth disease", weeksAgo: 10, nextInWeeks: 16, ...NV }, { name: "Brucellosis test (negative)", weeksAgo: 8, ...NV }, { name: "East Coast fever (ECF)", weeksAgo: 12, ...NV }], delivery: { fee: 80000, areas: ["Nyagatare", "Gatsibo", "Kayonza", "Kigali"], days: 3 } },
  { seller: "musanze-highland", cat: "cows", title: "Jersey cross cow", breed: "Jersey cross", gender: "female", about: "Calm cow giving 14 litres a day, third lactation. Fully vaccinated, with milk records.", age: "5 years", state: "sold", price: 950000, listedDaysAgo: 26, tag: "Ear tag", useCase: "Dairy", health: "excellent", rating: 4.8, reviews: 6, vaccines: [{ name: "Foot and mouth disease", weeksAgo: 9, nextInWeeks: 17, ...MV }, { name: "Lumpy skin disease", weeksAgo: 14, nextInWeeks: 38, ...MV }] },
  { seller: "nyagatare-dairy", cat: "cows", title: "Ankole bull", breed: "Ankole", gender: "male", about: "Strong Ankole bull with the long horns the breed is known for. Healthy and gentle to handle.", age: "3 years", state: "sold", price: 780000, listedDaysAgo: 20, tag: "Ear tag", useCase: "Breeding", health: "good", rating: 4.7, reviews: 3, vaccines: [{ name: "Foot and mouth disease", weeksAgo: 11, nextInWeeks: 15, ...NV }] },

  /* Pre-orders: nobody can pay for these yet */
  { seller: "huye-poultry", cat: "chickens", title: "Kuroiler chicks, next hatch", breed: "Kuroiler", about: "Reserve chicks from the next hatch. Vaccinated at the hatchery. A 30% deposit holds your place and the balance is paid on collection.", state: "preorder", price: 1300, minOrder: 50, listedDaysAgo: 6, expected: { kind: "hatch", inDays: 21, latestInDays: 24, quantity: 2000, taken: 1150, deposit: 30, confirmed: true }, delivery: { fee: 15000, areas: ["Huye", "Nyanza", "Muhanga", "Gisagara"], days: 1 } },
  { seller: "huye-poultry", cat: "chickens", title: "ISA Brown pullets, next batch", breed: "ISA Brown", about: "Point-of-lay pullets from the next batch, fully vaccinated. Pre-order with a 30% deposit.", state: "preorder", price: 7800, minOrder: 20, listedDaysAgo: 4, expected: { kind: "hatch", inDays: 50, latestInDays: 56, quantity: 400, taken: 210, deposit: 30 }, delivery: { fee: 20000, areas: ["Huye", "Nyanza", "Muhanga"], days: 2 } },
  { seller: "rubavu-hatchery", cat: "chickens", title: "Broiler day-old chicks (Cobb 500)", breed: "Cobb 500", about: "Fast-growing broilers ready in 6 weeks. Chicks come vaccinated and in ventilated boxes.", state: "preorder", price: 1150, minOrder: 100, listedDaysAgo: 5, expected: { kind: "hatch", inDays: 12, latestInDays: 14, quantity: 3000, taken: 1900, deposit: 30, confirmed: true }, delivery: { fee: 18000, areas: ["Rubavu", "Rutsiro", "Nyabihu", "Musanze"], days: 1 } },
  { seller: "rubavu-hatchery", cat: "ducks", title: "Pekin ducklings, next hatch", breed: "Pekin", about: "White Pekin ducklings, fast growers for meat. A 30% deposit reserves your lot.", state: "preorder", price: 3000, minOrder: 10, listedDaysAgo: 7, expected: { kind: "hatch", inDays: 18, latestInDays: 21, quantity: 500, taken: 310, deposit: 30 }, delivery: { fee: 12000, areas: ["Rubavu", "Karongi", "Rutsiro"], days: 1 } },
  { seller: "bugesera-tilapia", cat: "fish", title: "Tilapia fingerlings, next batch", breed: "Nile tilapia (monosex male)", about: "Next hatchery batch of male tilapia fingerlings. Pre-order now for pond stocking before the rains.", state: "preorder", price: 70, minOrder: 1000, listedDaysAgo: 3, expected: { kind: "hatch", inDays: 14, latestInDays: 17, quantity: 60000, taken: 34000, deposit: 30, confirmed: true }, delivery: { fee: 12000, areas: ["Bugesera", "Kigali", "Rwamagana"], days: 1 } },
  { seller: "nyagatare-dairy", cat: "cows", title: "Friesian calves, due births", breed: "Friesian", about: "Calves due from our tested heifers over the next weeks. Reserve a heifer or bull calf with a 30% deposit.", state: "preorder", price: 450000, minOrder: 1, listedDaysAgo: 9, expected: { kind: "birth", inDays: 45, latestInDays: 60, quantity: 8, taken: 5, deposit: 30 }, delivery: { fee: 80000, areas: ["Nyagatare", "Gatsibo", "Kayonza", "Kigali"], days: 3 } },
  { seller: "musanze-highland", cat: "cows", title: "Ankole calves, due births", breed: "Ankole", about: "Ankole calves expected this season from healthy, tested cows. Deposit holds a calf for you.", state: "preorder", price: 520000, minOrder: 1, listedDaysAgo: 8, expected: { kind: "birth", inDays: 60, latestInDays: 75, quantity: 6, taken: 2, deposit: 30 } },
  { seller: "musanze-highland", cat: "sheep", title: "Dorper lambs, due births", breed: "Dorper", about: "Dorper lambs expected next month. Thick, meaty and well suited to the highlands.", state: "preorder", price: 150000, minOrder: 1, listedDaysAgo: 6, expected: { kind: "birth", inDays: 40, latestInDays: 50, quantity: 15, taken: 9, deposit: 30 } },
  { seller: "kayonza-goats", cat: "goats", title: "Boer goat kids, due births", breed: "Boer", about: "Boer kids from registered does and a proven buck. Pre-order a male or female with a deposit.", state: "preorder", price: 180000, minOrder: 1, listedDaysAgo: 5, expected: { kind: "birth", inDays: 35, latestInDays: 45, quantity: 12, taken: 7, deposit: 30, confirmed: true }, delivery: { fee: 30000, areas: ["Kayonza", "Rwamagana", "Kirehe", "Nyagatare"], days: 2 } },
  { seller: "kayonza-goats", cat: "sheep", title: "Local sheep lambs, due births", breed: "Local (Rwandan)", about: "Local lambs due within the month. Hardy and easy to raise.", state: "preorder", price: 80000, minOrder: 1, listedDaysAgo: 4, expected: { kind: "birth", inDays: 33, latestInDays: 40, quantity: 20, taken: 11, deposit: 30 } },
  { seller: "rwamagana-piggery", cat: "pigs", title: "Landrace x Large White piglets, due", breed: "Landrace x Large White", about: "Litters due from our best sows. Piglets are weaned at 8 weeks, dewormed and iron-injected. Sold in pairs.", state: "preorder", price: 60000, minOrder: 2, listedDaysAgo: 7, expected: { kind: "birth", inDays: 28, latestInDays: 35, quantity: 40, taken: 22, deposit: 30 }, delivery: { fee: 25000, areas: ["Rwamagana", "Kayonza", "Gatsibo", "Kigali"], days: 2 } },
  { seller: "karongi-smallstock", cat: "other", title: "Turkey poults, next hatch", breed: "Bronze turkey", about: "Bronze turkey poults from the next hatch. Popular for Christmas, so reserve early.", state: "preorder", price: 12000, minOrder: 2, listedDaysAgo: 3, expected: { kind: "hatch", inDays: 30, latestInDays: 36, quantity: 60, taken: 28, deposit: 30 } },
];

/* ---------- Write it ---------- */

const categories = await gql<{ animal_categories: { id: string; slug: string }[] }>(`{ animal_categories { id slug } }`);
const catId = (slug: string) => {
  const c = categories.animal_categories.find((x) => x.slug === slug);
  if (!c) throw new Error(`The category "${slug}" does not exist.`);
  return c.id;
};

const existing = await gql<{ users: { id: string; email: string; sellers: { id: string }[] }[] }>(`{ users(where: { email: { _like: "demo.%@sample.example" } }) { id email sellers { id } } }`);
const sellerIds = new Map<string, string>();
let createdSellers = 0;

for (const s of sellers) {
  const email = `demo.${s.slug}@sample.example`;
  if (!DEMO_EMAIL.test(email)) throw new Error("Bad sample email.");
  const found = existing.users.find((u) => u.email === email);
  if (found?.sellers[0]) {
    sellerIds.set(s.slug, found.sellers[0].id);
    continue;
  }
  const made = await gql<{ insert_users_one: { id: string; sellers: { id: string }[] } }>(
    `mutation($o: users_insert_input!) { insert_users_one(object: $o) { id sellers { id } } }`,
    {
      o: {
        email,
        full_name: s.owner,
        role: "seller",
        status: "active",
        country: "Rwanda",
        city: s.city,
        district: s.district,
        email_verified_at: daysAgo(s.since).toISOString(),
        created_at: daysAgo(s.since).toISOString(),
        sellers: {
          data: [{ name: s.name, kind: s.kind, city: s.city, district: s.district, about: s.about, rating: s.rating, review_count: s.reviews, verification_status: "verified", verified_at: daysAgo(s.since - 3).toISOString(), created_at: daysAgo(s.since).toISOString() }],
        },
      },
    },
  );
  sellerIds.set(s.slug, made.insert_users_one.sellers[0].id);
  createdSellers++;
}

const have = await gql<{ listings: { title: string; seller_id: string }[] }>(`query($s: [uuid!]!) { listings(where: { seller_id: { _in: $s } }) { title seller_id } }`, { s: [...sellerIds.values()] });
let createdListings = 0;

for (const l of listings) {
  const sellerId = sellerIds.get(l.seller)!;
  const seller = sellers.find((s) => s.slug === l.seller)!;
  if (have.listings.some((x) => x.seller_id === sellerId && x.title === l.title)) continue;

  const listedOn = isoDate(daysAgo(l.listedDaysAgo));
  const createdAt = daysAgo(l.listedDaysAgo).toISOString();
  const isGroup = l.state === "soldout";

  // The animal's own record, with its vaccinations, so the listing shows health documents.
  let animalId: string | null = null;
  if (l.state !== "preorder") {
    const animal = await gql<{ insert_animals_one: { id: string } }>(
      `mutation($o: animals_insert_input!) { insert_animals_one(object: $o) { id } }`,
      {
        o: {
          name: l.title,
          category_id: catId(l.cat),
          breed: l.breed,
          kind: isGroup ? "group" : "individual",
          quantity: isGroup ? 0 : 1,
          gender: l.gender ?? null,
          owner_seller_id: sellerId,
          status: "sold",
          identifier_kind: l.tag ?? null,
          identifier_value: l.tag === "Microchip" ? `RW-${Math.floor(Math.random() * 9e14 + 1e14)}` : l.tag === "Ear tag" ? `RW-${seller.district.slice(0, 3).toUpperCase()}-${Math.floor(Math.random() * 9000 + 1000)}` : l.tag === "Batch ID" ? `B-${seller.district.slice(0, 3).toUpperCase()}-${Math.floor(Math.random() * 9000 + 1000)}` : null,
          city: seller.city,
          district: seller.district,
          verification_status: "verified",
          registered_on: listedOn,
          created_at: createdAt,
          animal_records: {
            data: (l.vaccines ?? []).map((v) => ({
              record_type: "vaccination",
              record_date: isoDate(new Date(Date.now() - v.weeksAgo * 7 * day)),
              summary: `${v.name} given by ${v.vet}`,
              vaccine_name: v.name,
              next_due_date: v.nextInWeeks ? isoDate(new Date(Date.now() + v.nextInWeeks * 7 * day)) : null,
              vet_clinic: v.clinic,
              scope: isGroup ? "batch" : "animal",
              source: "vet",
              recorded_by_name: v.vet,
              verification_status: "verified",
              details: { vet: { name: v.vet, clinic: v.clinic } },
            })),
          },
        },
      },
    );
    animalId = animal.insert_animals_one.id;
  }

  const delivery = [
    { method: "pickup", enabled: true, fee: 0, areas: "{}", lead_time_days: 0 },
    ...(l.delivery ? [{ method: "seller", enabled: true, fee: l.delivery.fee, areas: `{${l.delivery.areas.map((a) => `"${a}"`).join(",")}}`, lead_time_days: l.delivery.days }] : []),
  ];

  const base: Record<string, unknown> = {
    seller_id: sellerId,
    animal_id: animalId,
    category_id: catId(l.cat),
    title: l.title,
    breed: l.breed,
    description: l.about,
    age_text: l.age ?? null,
    gender: l.gender ?? null,
    purpose: l.purpose ?? "sale",
    unit_price: l.price,
    health_status: l.health ?? "good",
    city: seller.city,
    district: seller.district,
    location: `${seller.district}, ${seller.region}`,
    use_case: l.useCase ?? null,
    rating: l.rating ?? seller.rating,
    review_count: l.reviews ?? 0,
    is_featured: createdListings % 7 === 0,
    listed_on: listedOn,
    created_at: createdAt,
    listing_delivery_options: { data: delivery },
  };

  if (l.state === "preorder") {
    const e = l.expected!;
    Object.assign(base, {
      status: "active", listing_type: "upcoming", min_order: l.minOrder ?? 1, stock_available: 0,
      expected_kind: e.kind, expected_date: daysAhead(e.inDays), expected_latest_date: e.latestInDays ? daysAhead(e.latestInDays) : null,
      expected_quantity: e.quantity, preordered_quantity: e.taken, deposit_percent: e.deposit ?? 30, availability: e.confirmed ? "confirmed" : "expected",
    });
  } else if (l.state === "soldout") {
    Object.assign(base, { status: "active", listing_type: "batch", min_order: l.minOrder ?? 1, stock_available: 0, stock_reserved: 0, stock_sold: l.sold ?? 0 });
  } else {
    Object.assign(base, { status: "sold", listing_type: "individual", min_order: 1, stock_available: 0, stock_sold: 1 });
  }

  await gql(`mutation($o: listings_insert_input!) { insert_listings_one(object: $o) { id } }`, { o: base });
  createdListings++;
}

console.log(`Added ${createdSellers} sample sellers and ${createdListings} listings (${sellers.length} sellers and ${listings.length} listings in all).`);
