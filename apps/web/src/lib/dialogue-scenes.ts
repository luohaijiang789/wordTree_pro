export type DialogueScene = {
  image?: string;
  art?: "room" | "mall";
  label: string;
  pictureHref: string;
  actors: [string, string];
};
const visitor = "/learning/people/visitor-v1.svg",
  host = "/learning/people/host-v1.svg",
  colleague = "/learning/people/colleague-v1.svg",
  friend = "/learning/people/friend-v1.svg";
const cafe = {
  image: "/learning/scenes/cafe-v1.webp",
  label: "咖啡馆",
  pictureHref: "/explore/ielts/cafe-scene",
};
const station = {
  image: "/learning/scenes/station-v1.webp",
  label: "车站",
  pictureHref: "/explore/ielts/station-scene",
};
const park = {
  image: "/learning/scenes/park-v1.webp",
  label: "公园",
  pictureHref: "/explore/ielts/park-scene",
};
const library = {
  image: "/learning/scenes/library-v1.webp",
  label: "图书馆",
  pictureHref: "/explore/toefl/library-scene",
};
const room = {
  art: "room" as const,
  label: "房间",
  pictureHref: "/explore/ielts/room-map",
};
const mall = {
  art: "mall" as const,
  label: "商场",
  pictureHref: "/explore/ielts/mall-map",
};
export const dialogueScenes: Record<string, DialogueScene> = {
  "meet-neighbour": { ...room, actors: [visitor, friend] },
  "cafe-order": { ...cafe, actors: [visitor, host] },
  "restaurant-meal": { ...cafe, actors: [friend, host] },
  "clothes-shopping": { ...mall, actors: [visitor, colleague] },
  "ask-directions": { ...park, actors: [colleague, friend] },
  "train-ticket": { ...station, actors: [visitor, host] },
  "hotel-checkin": { ...room, actors: [friend, host] },
  "make-appointment": { ...mall, actors: [visitor, colleague] },
  "phone-message": { ...library, actors: [friend, host] },
  "make-plans": { ...park, actors: [visitor, friend] },
  "work-clarification": { ...library, actors: [colleague, host] },
  "ask-for-help": { ...station, actors: [friend, host] },
};
export function sceneFor(id: string): DialogueScene {
  return dialogueScenes[id] || { ...cafe, actors: [visitor, host] };
}
