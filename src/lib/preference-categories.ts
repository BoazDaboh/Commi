export const preferenceCategories = [
  { name: "Power & utilities", description: "The essentials that keep homes running.", icon: "power", ids: ["power", "water", "internet"] },
  { name: "Flooding & drainage", description: "Water on the streets and how it drains.", icon: "water", ids: ["flood", "drainage"] },
  { name: "Roads & movement", description: "Getting around and getting home.", icon: "roads", ids: ["roads", "traffic", "commute", "transport", "walkability", "parking"] },
  { name: "Safety & street conditions", description: "How secure and well-lit streets feel.", icon: "safety", ids: ["security", "lighting"] },
  { name: "Everyday essentials", description: "Shops, markets and neighbourhood services.", icon: "essentials", ids: ["markets", "shops", "waste"] },
  { name: "Schools & healthcare", description: "Access to learning and medical care.", icon: "care", ids: ["schools", "healthcare"] },
  { name: "Neighbourhood atmosphere", description: "Quiet surroundings and green spaces.", icon: "nature", ids: ["quiet", "green-spaces", "air-pollution", "population-density"] },
] as const;

export function categoryForPreference(id: string): string {
  return preferenceCategories.find((category) => (category.ids as readonly string[]).includes(id))?.name ?? "Neighbourhood atmosphere";
}

export function categoryDetails(name: string) {
  return preferenceCategories.find((category) => category.name === name);
}
