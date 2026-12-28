// nocheck: mirrored-unit-test - the unit tests live in the cosmos repository under tests/, outside the role directory core pulls
import {element} from "../dom.js";

export const PAN = {rise: 0.6, side: 0.6, cap: 512};

const LOW = 0.75;
const MARGIN = 0.05;

function earthSide(width, height) {
  return Math.min(PAN.side * Math.min(width, height), PAN.cap);
}

export function panFrames(width, height) {
  const side = earthSide(width, height);
  const left = (width - side) / 2;
  const top = Math.min(LOW * height - side / 2, (1 - MARGIN) * height - side);
  return {
    side,
    stars: [{transform: "translateY(0px)"}, {transform: `translateY(${-PAN.rise * height}px)`}],
    earth: [{transform: `translate(${left}px, ${height}px)`}, {transform: `translate(${left}px, ${top}px)`}],
  };
}

export class Pan {
  node;
  #author;
  #moves = [];

  constructor({time, author, notice, labels}) {
    const globe = element("cosmos-globe", {size: "fill", action: "none", ...(time ? {time} : {})});
    this.#author = element("div", {class: "author", lang: "en"},
      element("p", {class: "name"}, labels.name),
      element("p", {}, `${labels.by} ${author}`),
      element("a", {class: "alone", href: notice, target: "_blank", rel: "noopener noreferrer"}, labels.notice));
    this.node = element("div", {class: "earth"}, globe, this.#author);
  }

  animate(stars, {delay, duration, final}) {
    const timing = {delay, duration, easing: "ease-in-out", fill: "both"};
    this.#moves = [stars, this.node].map((node) => node.animate(null, timing));
    return [...this.#moves, this.#author.animate([{opacity: 0, visibility: "hidden"}, {opacity: 1, visibility: "visible"}], {...final, fill: "both"})];
  }

  fit() {
    const {stars, earth} = panFrames(innerWidth, innerHeight);
    this.#moves.forEach((move, index) => move.effect.setKeyframes([stars, earth][index]));
  }
}
