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
      categories: ["industrial"],
      body_form: "quadruped",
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
        capability_class: "autonomous-operation",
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
      categories: ["industrial"],
      body_form: "quadruped",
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
        capability_class: "sensing-inspection",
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
      categories: [],
      body_form: "quadruped",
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
        capability_class: "legged-locomotion",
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
      categories: ["humanoid"],
      body_form: "humanoid",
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
        capability_class: "manipulation",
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
      categories: ["research"],
      body_form: "robot_arm",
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
        capability_class: "programmable-control",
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
      categories: ["humanoid", "research"],
      body_form: "humanoid",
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
  {
    format: "profile-draft-v1",
    prepared_on: "2026-12-20",
    entity: {
      canonical_name: "Stretch",
      slug: "boston-dynamics-stretch",
      deployment_status_code: "commercially_available",
      summary:
        "Stretch is a mobile robot made by Boston Dynamics for handling boxes in warehouses, such as unloading trailers and containers.",
      non_affiliation_name: "Boston Dynamics",
      categories: ["industrial"],
      body_form: "mobile_manipulator",
    },
    sources: [
      {
        key: "stretch-page",
        url: "https://bostondynamics.com/products/stretch/",
        publisher: "Boston Dynamics",
        title: "Stretch - Mobile Warehouse Robots | Boston Dynamics",
        tier: "T2",
        fetch_mode: "full",
        what_to_copy:
          "The sections “Elevate case handling”, “Fast to Deploy”, “Flexible”, “Trailer Unloading” and the customer quotes.",
      },
    ],
    claims: [
      {
        property: "payload_kg",
        value: "Boxes up to 50 pounds",
        unit: "lb",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "stretch-page",
            quote:
              "Stretch can handle a wide range of package types and sizes, from standard brown to highly graphical, up to 50 pounds.",
          },
        ],
      },
      {
        property: "capability",
        value: "Moves hundreds of cases an hour",
        evidence_class: "MD",
        confidence: "medium",
        capability_status: "claimed",
        capability_class: "load-handling",
        quotes: [
          { source: "stretch-page", quote: "With the ability to move hundreds of cases an hour" },
        ],
      },
      {
        property: "capability",
        value: "Decides in real time, so no pre-programming is needed before work",
        evidence_class: "MD",
        confidence: "medium",
        capability_status: "claimed",
        capability_class: "autonomous-operation",
        quotes: [
          {
            source: "stretch-page",
            quote:
              "Since the robot makes all decisions in real time, no pre-programming is required before putting Stretch to work.",
          },
        ],
      },
      {
        property: "deployment",
        value:
          "Unloading trailers and containers in warehouses; the page quotes customers including Gap Inc.",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "stretch-page",
            quote: "For unloading trailers and containers, let Stretch do the heavy lifting.",
          },
          {
            source: "stretch-page",
            quote: "Safety is a big reason we want Stretch to unload trailers.",
          },
        ],
      },
    ],
  },
  {
    format: "profile-draft-v1",
    prepared_on: "2026-12-20",
    notes: [
      "The B2 page shows no price or way to buy (only the site-wide store link), so the status is “Status unclear”. If Unitree's store sells the B2, change the status on the draft before submitting and add the store page as a source.",
      "The page's application sections (power inspection, emergency rescue, industrial inspection) are what it is designed for, not named deployments, so they are not entered.",
    ],
    entity: {
      canonical_name: "B2",
      slug: "unitree-b2",
      deployment_status_code: "status_unclear",
      summary: "B2 is an industrial four-legged robot made by Unitree Robotics.",
      non_affiliation_name: "Unitree Robotics",
      categories: ["industrial"],
      body_form: "quadruped",
    },
    sources: [
      {
        key: "b2-page",
        url: "https://www.unitree.com/b2/",
        publisher: "Unitree Robotics",
        tier: "T2",
        fetch_mode: "full",
        what_to_copy: "The B2 figures (speed, loads, endurance) and the weight and battery rows.",
      },
    ],
    claims: [
      {
        property: "mass_kg",
        value: "About 60 kg with battery",
        unit: "kg",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [{ source: "b2-page", quote: "60kg Total weight (battery included)" }],
      },
      {
        property: "payload_kg",
        value: "More than 40 kg while walking continuously; at least 120 kg standing",
        unit: "kg",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          { source: "b2-page", quote: "Continuous walking load >40kg" },
          { source: "b2-page", quote: "Standing load ≥120kg" },
        ],
      },
      {
        property: "top_speed_m_s",
        value: "More than 6 m/s running",
        unit: "m/s",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          { source: "b2-page", quote: "Fastest running industrial-grade quadruped robot at6m/s" },
        ],
      },
      {
        property: "battery_life_h",
        value: "4 to 6 hours",
        unit: "h",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [{ source: "b2-page", quote: "Battery life 4-6h" }],
      },
    ],
  },
  {
    format: "profile-draft-v1",
    prepared_on: "2026-12-20",
    notes: ["The page also shows the heavier H1-2. Every figure here is from the H1 column only."],
    entity: {
      canonical_name: "H1",
      slug: "unitree-h1",
      deployment_status_code: "commercially_available",
      summary:
        "H1 is a full-size humanoid robot made by Unitree Robotics. A later, heavier version, H1-2, is listed on the same page.",
      non_affiliation_name: "Unitree Robotics",
      categories: ["humanoid"],
      body_form: "humanoid",
    },
    sources: [
      {
        key: "h1-page",
        url: "https://www.unitree.com/h1/",
        publisher: "Unitree Robotics",
        tier: "T2",
        fetch_mode: "full",
        what_to_copy: "The “Unitree H1” figures and the notes at the end of the parameter table.",
      },
    ],
    claims: [
      {
        property: "height_m",
        value: "About 180 cm",
        unit: "cm",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [{ source: "h1-page", quote: "Height about 180CM" }],
      },
      {
        property: "mass_kg",
        value: "About 47 kg",
        unit: "kg",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [{ source: "h1-page", quote: "Weight about 47kg" }],
      },
      {
        property: "moving_speed_m_s",
        value: "3.3 m/s (the maker calls it a world record)",
        unit: "m/s",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [{ source: "h1-page", quote: "Moving speed of 3.3m/s(world record)" }],
      },
      {
        property: "limitation",
        value:
          "The maker says humanoid robots are at an early stage and advises buyers to understand their limitations first",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "h1-page",
            quote:
              "Individual users are strongly advised to thoroughly understand the limitations of humanoid robots before making a purchase.",
          },
        ],
      },
    ],
  },
  {
    format: "profile-draft-v1",
    prepared_on: "2026-12-20",
    notes: [
      "Gen3 comes with six or seven joints; values that differ say which version they belong to.",
    ],
    entity: {
      canonical_name: "Gen3",
      slug: "kinova-gen3",
      deployment_status_code: "commercially_available",
      summary:
        "Gen3 is a lightweight robot arm made by Kinova for research and professional use, with six or seven joints.",
      non_affiliation_name: "Kinova",
      categories: ["research"],
      body_form: "robot_arm",
    },
    sources: [
      {
        key: "gen3-page",
        url: "https://www.kinovarobotics.com/product/gen3-robots",
        publisher: "Kinova",
        tier: "T2",
        fetch_mode: "full",
        what_to_copy:
          "The specifications block, the introduction and the answer to “What is the repeatability of Gen3?”.",
      },
    ],
    claims: [
      {
        property: "payload_kg",
        value: "2 kg over its full reach, 4 kg in mid-range (both versions)",
        unit: "kg",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          { source: "gen3-page", quote: "Payload (full-range continuous) 2 kg / 4.4 lbs" },
          { source: "gen3-page", quote: "Payload (mid-range continuous) 4 kg / 8.8 lbs" },
        ],
      },
      {
        property: "degrees_of_freedom",
        value: "6 or 7, by version",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          { source: "gen3-page", quote: "You can have either six or seven degrees of freedom" },
        ],
      },
      {
        property: "mass_kg",
        value: "7.2 kg (6 joints) or 8.2 kg (7 joints)",
        unit: "kg",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [{ source: "gen3-page", quote: "Total weight 7.2 kg / 16 lbs / 8.2 kg / 18 lbs" }],
      },
      {
        property: "reach_mm",
        value: "891 mm (6 joints) or 902 mm (7 joints)",
        unit: "mm",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [{ source: "gen3-page", quote: "Maximum reach 891 mm / 902 mm" }],
      },
      {
        property: "capability",
        value: "Low-level and high-level control, for all levels of expertise",
        evidence_class: "MD",
        confidence: "medium",
        capability_status: "claimed",
        capability_class: "programmable-control",
        quotes: [
          {
            source: "gen3-page",
            quote: "adaptable for all levels of expertise with low-level and high-level control",
          },
        ],
      },
      {
        property: "deployment",
        value: "Research and development at universities, startups and companies",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "gen3-page",
            quote: "hundreds of universities, startups, and corporations are trusting",
          },
        ],
      },
    ],
  },
  {
    format: "profile-draft-v1",
    prepared_on: "2026-12-20",
    entity: {
      canonical_name: "Oz",
      slug: "naio-oz",
      deployment_status_code: "commercially_available",
      summary:
        "Oz is a small autonomous farm robot made by Naïo Technologies in France, for sowing and weeding in market gardens and specialty crops.",
      non_affiliation_name: "Naïo Technologies",
      categories: ["agricultural"],
      body_form: "wheeled_field",
    },
    sources: [
      {
        key: "oz-page",
        url: "https://www.naio-technologies.com/en/oz-robot/",
        publisher: "Naïo Technologies",
        title: "OZ Robot - Naïo Technologies",
        tier: "T2",
        fetch_mode: "full",
        what_to_copy:
          "The opening lines, “Up to 8 hours of operation”, the farm stories and the question about maps.",
      },
    ],
    claims: [
      {
        property: "battery_life_h",
        value: "Up to 8 hours of operation",
        unit: "h",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [{ source: "oz-page", quote: "Up to 8 hours of operation" }],
      },
      {
        property: "capability",
        value: "Sows, marks rows, cultivates and weeds",
        evidence_class: "MD",
        confidence: "medium",
        capability_status: "claimed",
        capability_class: "farm-work",
        quotes: [
          {
            source: "oz-page",
            quote: "Sow, mark rows, cultivate, and weed in market gardening or specialty crops.",
          },
        ],
      },
      {
        property: "capability",
        value: "Guides itself with RTK positioning, so rows need no string lines",
        evidence_class: "MD",
        confidence: "medium",
        capability_status: "claimed",
        capability_class: "autonomous-navigation",
        quotes: [{ source: "oz-page", quote: "Maximize your planted area with RTK autoguidance" }],
      },
      {
        property: "limitation",
        value: "Needs a map of each crop, which the user makes",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "oz-page",
            quote:
              "To operate, the OZ robot needs a map that the user can create in just a few minutes for each crop.",
          },
        ],
      },
      {
        property: "deployment",
        value:
          "Market gardens and specialty crops; the page names farms using it, such as La Soléiade",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          { source: "oz-page", quote: "OZ transforms aromatic plant cultivation at La Soléiade" },
        ],
      },
    ],
  },
  {
    format: "profile-draft-v1",
    prepared_on: "2026-12-20",
    notes: [
      "The autonomy claim is the maker's own wording (“99% autonomous”, “Level 4”). Apply the autonomy rubric before approving it, and keep it as the maker's claim.",
    ],
    entity: {
      canonical_name: "Starship robot",
      slug: "starship-robot",
      deployment_status_code: "operational",
      summary:
        "The Starship robot is a small six-wheeled robot made by Starship Technologies that delivers food, groceries and supplies on sidewalks and at industrial sites.",
      non_affiliation_name: "Starship Technologies",
      categories: ["mobility"],
      body_form: "wheeled_delivery",
    },
    sources: [
      {
        key: "starship-page",
        url: "https://www.starship.xyz/",
        publisher: "Starship Technologies",
        tier: "T2",
        fetch_mode: "full",
        what_to_copy: "The section “The only Physical AI proven at scale” and the news headlines.",
      },
    ],
    claims: [
      {
        property: "autonomy",
        value: "The maker says its robots are 99% autonomous and operate at Level 4",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "starship-page",
            quote: "Starship robots are 99% autonomous and operate at Level 4.",
          },
        ],
      },
      {
        property: "deployment",
        value: "More than 10 million deliveries of hot food, groceries and industrial supplies",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          { source: "starship-page", quote: "They have completed over 10 million deliveries" },
          {
            source: "starship-page",
            quote: "Our robots deliver hot food, groceries and industrial supplies",
          },
        ],
      },
      {
        property: "deployment",
        value: "Grocery deliveries in Finland with S Group (one million completed)",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "starship-page",
            quote: "One Million Grocery Deliveries Completed in Finland with S Group",
          },
        ],
      },
      {
        property: "capability",
        value: "Finds its way using radar, cameras, other sensors and machine learning",
        evidence_class: "MD",
        confidence: "medium",
        capability_status: "claimed",
        capability_class: "autonomous-navigation",
        quotes: [
          {
            source: "starship-page",
            quote:
              "using a combination of radars, cameras, sensors and machine learning to identify objects and navigate the world around them",
          },
        ],
      },
    ],
  },
];

/** A prepared profile by its web address, or undefined. */
export function preparedProfile(slug: string): ProfileFile | undefined {
  return PREPARED_PROFILES.find((p) => p.entity.slug === slug);
}
