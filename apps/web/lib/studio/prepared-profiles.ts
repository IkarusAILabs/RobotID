import type { ProfileFile } from "./profile-import";

/*
 * Prepared profiles for the Studio import, one per entry guide in docs/editorial/. Each was
 * prepared from the maker's own pages on the date given; nothing here is published until
 * editors import it, paste the source text from the live page, and two of them review it.
 * Quotes are kept to the shortest passage, and avoid characters that copy differently
 * (curly apostrophes, special dashes), so the word-for-word check fails only on real change.
 * A source without a title asks the editor for the one in their browser tab.
 */
export const PREPARED_PROFILES: readonly ProfileFile[] = [
  {
    format: "profile-draft-v1",
    prepared_on: "2026-12-19",
    entity: {
      canonical_name: "Spot",
      slug: "spot",
      deployment_status_code: "commercially_available",
      summary:
        "Spot is a four-legged mobile robot made by Boston Dynamics. It is used mainly for industrial sensing and inspection, carrying sensors on its back.",
      non_affiliation_name: "Boston Dynamics",
    },
    sources: [
      {
        key: "spot-page",
        url: "https://bostondynamics.com/products/spot/",
        publisher: "Boston Dynamics",
        title: "Spot | Boston Dynamics",
        tier: "T2",
        fetch_mode: "full",
        what_to_copy:
          "The line under the heading, the sentences starting “From factory floors” and “Spot can operate without interventions”, and the whole Spot Specifications section.",
      },
    ],
    claims: [
      {
        property: "payload_kg",
        value: "20.43 kg (45 lbs)",
        unit: "kg",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "spot-page",
            quote: "20.43 kg (45 lbs)",
            locator: "Specifications: Payload mounting, Max Weight",
          },
        ],
      },
      {
        property: "mass_kg",
        value: "33.8 kg (74.5 lb), with battery",
        unit: "kg",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "spot-page",
            quote: "33.8 kg (74.5 lb)",
            locator: "Specifications: Net Mass/Weight (Spot with battery)",
          },
        ],
      },
      {
        property: "top_speed_m_s",
        value: "1.6 m/s",
        unit: "m/s",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [{ source: "spot-page", quote: "1.6 m/s", locator: "Specifications: Max Speed" }],
      },
      {
        property: "battery_life_h",
        value: "90 minutes on average; varies with payload and conditions",
        unit: "min",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          { source: "spot-page", quote: "90 mins", locator: "Specifications: Average Runtime" },
        ],
      },
      {
        property: "deployment",
        value: "Factory floors, construction sites and research labs",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "spot-page",
            quote: "From factory floors to construction sites to research labs and beyond",
          },
        ],
      },
      {
        property: "capability",
        value:
          "Operates without interventions: charges itself, replans around new obstacles and rights itself after a fall",
        evidence_class: "MD",
        confidence: "medium",
        capability_status: "claimed",
        quotes: [
          { source: "spot-page", quote: "Spot can operate without interventions" },
          {
            source: "spot-page",
            quote:
              "autonomously charging, dynamically replanning around new obstacles, and self-righting if it falls",
          },
        ],
      },
    ],
  },
  {
    format: "profile-draft-v1",
    prepared_on: "2026-12-19",
    notes: [
      "ANYbotics' site refuses automatic copies, so the Studio cannot copy it: open “Only if the Studio can’t copy…” and paste the lines that contain the four quotes.",
      "The page names no model (such as D). Don't mix in figures from the separate ANYmal X page.",
      "Choose “Commercially available” only if the page shows ANYmal can be ordered; otherwise change the status before submitting, or stop and ask a senior editor.",
      "Battery life is left out: its figures are split across lines on the page. Add it by hand from the stored text if it reads clearly.",
    ],
    entity: {
      canonical_name: "ANYmal",
      slug: "anymal",
      deployment_status_code: "commercially_available",
      summary:
        "ANYmal is a four-legged robot made by ANYbotics for autonomous inspection in industrial plants.",
      non_affiliation_name: "ANYbotics",
    },
    sources: [
      {
        key: "anymal-page",
        url: "https://www.anybotics.com/robotics/anymal/",
        publisher: "ANYbotics",
        tier: "T2",
        fetch_mode: "full",
        what_to_copy:
          "The opening description, the sentence about payload, and the figures block (walking speed, run-time).",
      },
    ],
    claims: [
      {
        property: "payload_kg",
        value: "10 kg in addition to its own equipment",
        unit: "kg",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [{ source: "anymal-page", quote: "ANYmal can carry an additional 10 kg payload" }],
      },
      {
        property: "walking_speed_m_s",
        value: "0.75 m/s normal walking speed",
        unit: "m/s",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [{ source: "anymal-page", quote: "0.75 m/s", locator: "Normal walking speed" }],
      },
      {
        property: "capability",
        value: "Autonomous inspection with built-in sensors",
        evidence_class: "MD",
        confidence: "medium",
        capability_status: "claimed",
        quotes: [
          {
            source: "anymal-page",
            quote:
              "A robust, autonomous, agile inspection solution with ready-to-go high quality sensors",
          },
        ],
      },
      {
        property: "deployment",
        value: "Industrial plants",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          { source: "anymal-page", quote: "Purpose-built for intricate industrial plants." },
        ],
      },
    ],
  },
  {
    format: "profile-draft-v1",
    prepared_on: "2026-12-19",
    notes: [
      "Go2 is sold in several versions; only facts that hold for all of them are included (see the guide).",
    ],
    entity: {
      canonical_name: "Go2",
      slug: "unitree-go2",
      deployment_status_code: "commercially_available",
      summary: "Go2 is a four-legged robot made by Unitree Robotics, sold in several versions.",
      non_affiliation_name: "Unitree Robotics",
    },
    sources: [
      {
        key: "go2-page",
        url: "https://www.unitree.com/go2",
        publisher: "Unitree Robotics",
        tier: "T2",
        fetch_mode: "full",
        what_to_copy:
          "The specification table (with the “Weight (with battery)” row) and the “Advanced AI Mode” text.",
      },
    ],
    claims: [
      {
        property: "mass_kg",
        value: "About 15 kg with battery (all versions)",
        unit: "kg",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [{ source: "go2-page", quote: "About 15kg", locator: "Weight (with battery)" }],
      },
      {
        property: "capability",
        value:
          "Learned gaits such as walking upside down, rolling over and climbing over obstacles",
        evidence_class: "MD",
        confidence: "medium",
        capability_status: "claimed",
        quotes: [
          {
            source: "go2-page",
            quote:
              "learned advanced gaits such as upside-down walking, adaptive roll-over, and climbing over obstacles",
          },
        ],
      },
    ],
  },
  {
    format: "profile-draft-v1",
    prepared_on: "2026-12-20",
    notes: [
      "The page's table has G1 and G1 EDU columns; only facts that hold for both are included (see the guide).",
    ],
    entity: {
      canonical_name: "G1",
      slug: "unitree-g1",
      deployment_status_code: "commercially_available",
      summary:
        "G1 is a humanoid robot made by Unitree Robotics, sold in a standard and an EDU version.",
      non_affiliation_name: "Unitree Robotics",
    },
    sources: [
      {
        key: "g1-page",
        url: "https://www.unitree.com/g1",
        publisher: "Unitree Robotics",
        tier: "T2",
        fetch_mode: "full",
        what_to_copy:
          "The “Unitree G1 Parameter” table and the sentence about the hands (it contains “can simulate human hands”).",
      },
    ],
    claims: [
      {
        property: "mass_kg",
        value: "About 35 kg with battery (G1 EDU: more than 35 kg)",
        unit: "kg",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [{ source: "g1-page", quote: "Approx. 35kg", locator: "Weight (With Battery)" }],
      },
      {
        property: "battery_life_h",
        value: "About 2 hours (both versions)",
        unit: "h",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [{ source: "g1-page", quote: "Approx. 2h", locator: "Battery Life" }],
      },
      {
        property: "capability",
        value: "Hands that imitate human hands for precise handling of objects",
        evidence_class: "MD",
        confidence: "medium",
        capability_status: "claimed",
        quotes: [
          {
            source: "g1-page",
            quote: "can simulate human hands to achieve precise operation of objects",
          },
        ],
      },
    ],
  },
  {
    format: "profile-draft-v1",
    prepared_on: "2026-12-20",
    entity: {
      canonical_name: "Franka Research 3",
      slug: "franka-research-3",
      deployment_status_code: "commercially_available",
      summary:
        "Franka Research 3 is a robot arm with seven joints made by Franka Robotics in Germany, built for robotics research.",
      non_affiliation_name: "Franka Robotics",
    },
    sources: [
      {
        key: "fr3-page",
        url: "https://franka.de/franka-research-3",
        publisher: "Franka Robotics",
        tier: "T2",
        fetch_mode: "full",
        what_to_copy:
          "The figures block (payload, reach, position repeatability, degrees of freedom) and the paragraphs about the arm, research use and low-level access.",
      },
    ],
    claims: [
      {
        property: "payload_kg",
        value: "3 kg",
        unit: "kg",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [{ source: "fr3-page", quote: "3 kg", locator: "Payload" }],
      },
      {
        property: "reach_mm",
        value: "855 mm",
        unit: "mm",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [{ source: "fr3-page", quote: "855 mm", locator: "Reach" }],
      },
      {
        property: "degrees_of_freedom",
        value: "7",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          { source: "fr3-page", quote: "The 7 degrees of freedom Arm of Franka Research 3" },
        ],
      },
      {
        property: "position_repeatability_mm",
        value: "Better than ±0.1 mm",
        unit: "mm",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [{ source: "fr3-page", quote: "0.1 mm", locator: "Position repeatability" }],
      },
      {
        property: "capability",
        value: "Gives researchers low-level access to the robot's control and learning",
        evidence_class: "MD",
        confidence: "medium",
        capability_status: "claimed",
        quotes: [
          {
            source: "fr3-page",
            quote: "easy-to-use robot features as well as with low-level access to robot",
          },
        ],
      },
      {
        property: "deployment",
        value: "Robotics research",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          { source: "fr3-page", quote: "to reproduce, advance and share cutting-edge research." },
        ],
      },
    ],
  },
  {
    format: "profile-draft-v1",
    prepared_on: "2026-12-20",
    notes: [
      "The Education and Professional versions differ only in computing; the figures are the same in both blocks.",
    ],
    entity: {
      canonical_name: "Booster T2",
      slug: "booster-t2",
      deployment_status_code: "commercially_available",
      summary:
        "Booster T2 is a humanoid robot made by Booster Robotics as a platform for developers, sold in an Education and a Professional version.",
      non_affiliation_name: "Booster Robotics",
    },
    sources: [
      {
        key: "t2-page",
        url: "https://www.booster.tech/booster-t2",
        publisher: "Booster Robotics",
        title: "Booster T2 | Flagship Embodied Development Platform",
        tier: "T2",
        fetch_mode: "full",
        what_to_copy: "One of the specification blocks, with its footnotes.",
      },
    ],
    claims: [
      {
        property: "payload_kg",
        value: "10 kg with both arms at most; varies with arm posture",
        unit: "kg",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [{ source: "t2-page", quote: "Maximum Dual-Arm Payload: 10 kg" }],
      },
      {
        property: "mass_kg",
        value: "About 42 kg; varies with version and options",
        unit: "kg",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [{ source: "t2-page", quote: "Weight: ~42 kg" }],
      },
      {
        property: "height_m",
        value: "About 1.4 m standing",
        unit: "m",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [{ source: "t2-page", quote: "Height (standing): ~1.4 m (140 cm)" }],
      },
      {
        property: "walking_speed_m_s",
        value: "3 m/s walking speed",
        unit: "m/s",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [{ source: "t2-page", quote: "Walking Speed: 3 m/s" }],
      },
      {
        property: "battery_life_h",
        value: "2 hours of continuous walking",
        unit: "h",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [{ source: "t2-page", quote: "Battery Life: 2 hours of continuous walking" }],
      },
      {
        property: "degrees_of_freedom",
        value: "31 in total",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [{ source: "t2-page", quote: "Total DoFs: 31" }],
      },
    ],
  },
];

/** A prepared profile by its web address, or undefined. */
export function preparedProfile(slug: string): ProfileFile | undefined {
  return PREPARED_PROFILES.find((p) => p.entity.slug === slug);
}
