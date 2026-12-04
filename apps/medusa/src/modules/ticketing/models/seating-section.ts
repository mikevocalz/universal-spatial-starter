import { model } from "@medusajs/framework/utils"

// One area of a venue's seating map. General admission sections are counted
// by people; reserved sections are counted seat by seat (see Seat). The
// recipe models this as VenueRow with a row type; a section holds rows here so
// a hall can mix standing room and numbered seats.
export const SeatingSection = model
  .define("ticketing_section", {
    id: model.id({ prefix: "tsec" }).primaryKey(),
    business_id: model.text(),
    venue_id: model.text(),
    name: model.text(),
    kind: model.enum(["general_admission", "reserved"]),
    /** People the section holds. For a reserved section, its seat count. */
    capacity: model.number(),
  })
  .indexes([{ on: ["venue_id", "name"], unique: true }, { on: ["business_id"] }])
