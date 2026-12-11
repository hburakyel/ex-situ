// One blue and one orange for the whole page: the colour bar on the left edge and the arcs on the map.
export const BLUE = "#2096ed"
export const ORANGE = "#fd961b"
const hex = (h: string): [number, number, number] => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]
export const BLUE_RGB = hex(BLUE)
export const ORANGE_RGB = hex(ORANGE)
export const RED = "#f73f1b"
export const RED_RGB = hex(RED)

// The strip follows the printed colour scale on the museum photographs: its ten colours in order (purple through red), then four steps of its grey ramp (light to black). Sampled from the photographs. A card with no picture takes one by a stable hash of its name.
export const STRIP = ["#912999", "#5f3cb1", "#275bcd", BLUE, "#20b0be", "#249a44", "#98d831", "#feff28", ORANGE, RED, "#b3b5b4", "#7f7f7d", "#50504e", "#262725"]
export const stripFor = (name: string) => { let h = 0; for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) | 0; return STRIP[Math.abs(h) % STRIP.length] }
// Readable text on a strip colour: black on the light ones, white on the dark ones.
export const inkFor = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
  return 0.299 * r + 0.587 * g + 0.114 * b > 150 ? "#000" : "#fff"
}
// Pictureless squares vary in proportion like the pictures do, by a stable hash of the id.
const RATIOS = [0.75, 1, 1.33, 1.5, 1]
export const ratioFor = (name: string) => { let h = 7; for (let i = 0; i < name.length; i++) h = (h * 33 + name.charCodeAt(i)) | 0; return RATIOS[Math.abs(h) % RATIOS.length] }
