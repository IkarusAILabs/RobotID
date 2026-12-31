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
      {
        property: "software",
        value: "Spot SDK for building applications and payloads; Orbit software to manage a fleet and its inspections",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "spot-page",
            quote: "Develop applications and payloads for Spot using the Boston Dynamics Spot SDK",
          },
          {
            source: "spot-page",
            quote: "Orbit is a window into your robotic world—a unified ecosystem to manage your facility, Spot fleet, and industrial inspections.",
          },
        ],
      },
    ],
  },
  {
    format: "profile-draft-v1",
    prepared_on: "2026-12-19",
    notes: [
      "The software claims come from trade press (ASME, The Robot Report), marked “Publicly reported”: ANYbotics' own software pages refuse automatic copies too (checked 2026-12-20).",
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
      {
        key: "anymal-asme",
        url: "https://www.asme.org/topics-resources/content/open-source-software-boosts-quadrapedal-robots",
        publisher: "ASME",
        title: "Open source programs help ANYmal move - ASME",
        tier: "T4",
        fetch_mode: "full",
        what_to_copy: "The paragraph quoting ANYbotics' chief technology officer on ROS.",
      },
      {
        key: "anymal-trr",
        url: "https://www.therobotreport.com/anybotics-launches-data-navigator-unlock-value-inspection-data/",
        publisher: "The Robot Report",
        title: "ANYbotics launches Data Navigator to unlock the value of inspection data - The Robot Report",
        tier: "T4",
        fetch_mode: "full",
        what_to_copy: "The paragraphs describing Data Navigator.",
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
      {
        property: "software",
        value: "Built on ROS (Robot Operating System, open source), with ANYbotics' own software on top (trade press quoting the maker)",
        evidence_class: "PR",
        confidence: "medium",
        quotes: [
          {
            source: "anymal-asme",
            quote: "The ANYmal operating software is based on the Robot Operating System (ROS), which is 100 percent open source",
          },
        ],
      },
      {
        property: "software",
        value: "Data Navigator: software for the inspection data the robots collect, on premises or in the cloud (trade press, 2025)",
        evidence_class: "PR",
        confidence: "medium",
        quotes: [
          {
            source: "anymal-trr",
            quote: "providing seamless access to asset health insights generated by ANYmal robots",
          },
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
      categories: ["research"],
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
      {
        property: "software",
        value: "Phone app for remote monitoring and LiDAR mapping; over-the-air software updates; walking gaits learned in AI simulation",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "go2-page",
            quote: "With L2 LiDAR and a dedicated App, you can construct point cloud map within a certain area, and specify a path for Go2 to move autonomously.",
          },
          {
            source: "go2-page",
            quote: "With user authorisation, the robot automatically connects to a cloud-based OTA service to upgrade its own programs",
          },
          {
            source: "go2-page",
            quote: "Through large-scale AI simulation training, the Go2 robot has learned advanced gaits",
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
      {
        property: "software",
        value: "Movement driven by imitation and reinforcement learning; over-the-air software updates",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "g1-page",
            quote: "Imitation & reinforcement learning driven",
          },
          {
            source: "g1-page",
            quote: "Continuous OTA Software Upgrade and Update",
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
      {
        property: "software",
        value: "Franka Control Interface (FCI) and libfranka for real-time control at 1 kHz; works with ROS 2, C++, MATLAB & Simulink; Desk API",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "fr3-page",
            quote: "Join the ever-growing Franka Robotics community and leverage C++, ROS 2, or MATLAB & Simulink to accelerate robotics innovation.",
          },
          {
            source: "fr3-page",
            quote: "FCI bypasses the robot’s Control to let researchers run their own control algorithms in external real-time capable PCs at 1 kHz.",
          },
          {
            source: "fr3-page",
            quote: "The new Desk API enables you to programmatically administrate and operate FR3.",
          },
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
      {
        key: "t2-sdk",
        url: "https://github.com/BoosterRobotics/booster_robotics_sdk",
        publisher: "Booster Robotics",
        title: "Booster Robotics SDK (GitHub)",
        tier: "T2",
        fetch_mode: "full",
        what_to_copy: "The README's opening lines on the C++ and Python SDKs.",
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
      {
        property: "software",
        value: "Open developer platform with a C++ SDK and a Python SDK; Booster App; firmware updates",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "t2-page",
            quote: "Powered by open platform capabilities, Booster T2 connects developers' boundless creativity with real-world execution.",
          },
          {
            source: "t2-page",
            quote: "Firmware Upgrade: Supported",
          },
          {
            source: "t2-sdk",
            quote: "This release package provides the C++ SDK. Python SDK delivery is handled by the pip package.",
          },
        ],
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
      {
        key: "stretch-bd-warehouse",
        url: "https://bostondynamics.com/solutions/warehouse-automation/",
        publisher: "Boston Dynamics",
        title: "Warehouse Automation Solutions | Boston Dynamics",
        tier: "T3",
        fetch_mode: "full",
        what_to_copy: "The sentence starting “Install and put Stretch to work”.",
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
      {
        property: "software",
        value: "Handles boxes without programming their types or sizes in advance",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "stretch-bd-warehouse",
            quote: "no pre-programming of box types or sizes is necessary",
          },
        ],
      },
    ],
  },
  {
    format: "profile-draft-v1",
    prepared_on: "2026-12-20",
    notes: [
      "The B2 page itself shows no price. Checked 2026-12-31: Unitree's shop has a B2 page (shop.unitree.com/products/unitree-b2, not readable automatically) and a UK reseller lists it with a price and a delivery time (scan.co.uk). Add the shop page as a source.",
      "The page's application sections (power inspection, emergency rescue, industrial inspection) are what it is designed for, not named deployments, so they are not entered.",
    ],
    entity: {
      canonical_name: "B2",
      slug: "unitree-b2",
      deployment_status_code: "commercially_available",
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
      {
        property: "software",
        value: "Two onboard computers (one for the robot's own functions, one for developers); over-the-air software updates",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "b2-page",
            quote: "Standard Configuration: Intel Core i5 (Platform Function), Intel Core i7 (User Development)",
          },
          {
            source: "b2-page",
            quote: "Continuous OTA Software Upgrade and Update",
          },
        ],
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
      {
        property: "software",
        value: "Two onboard computers (one for the robot's own functions, one for developers); over-the-air software updates",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "h1-page",
            quote: "Standard configuration: Intel Core i5(Platform Function) ,Intel Core i7(User Development)",
          },
          {
            source: "h1-page",
            quote: "Continuous OTA Software Upgrade and Update",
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
      {
        property: "software",
        value: "Kinova Kortex API and web app; ROS and ROS 2; C++, Python and MATLAB",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "gen3-page",
            quote: "Gen3 easily integrates with other technologies using the KINOVA KORTEX™ API software",
          },
          {
            source: "gen3-page",
            quote: "ROS and ROS2",
          },
          {
            source: "gen3-page",
            quote: "Advanced programming in C++ and Python environments",
          },
          {
            source: "gen3-page",
            quote: "MATLAB hardware support package",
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
      {
        property: "software",
        value: "RTK satellite guidance along saved field maps, so rows need no string lines",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "oz-page",
            quote: "Maximize your planted area with RTK autoguidance—no more string lines for row marking.",
          },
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
      {
        property: "software",
        value: "Machine learning, with radars, cameras and sensors, to identify objects and navigate",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "starship-page",
            quote: "using a combination of radars, cameras, sensors and machine learning to identify objects and navigate the world around them",
          },
        ],
      },
    ],
  },
  {
    format: "profile-draft-v1",
    prepared_on: "2026-12-20",
    notes: [
      "Status: the page invites hospitals to add Moxi and quotes hospital staff using it. Keep “Commercially available” only if the page still offers it to hospitals.",
      "The autonomy claim is the maker's own wording. Apply the autonomy rubric before approving it.",
    ],
    entity: {
      canonical_name: "Moxi",
      slug: "diligent-moxi",
      deployment_status_code: "commercially_available",
      summary: "Moxi is a hospital robot made by Diligent Robotics. It drives through hospitals with an arm and hand, fetching and delivering supplies, lab samples and medications for clinical staff.",
      non_affiliation_name: "Diligent Robotics",
      categories: ["healthcare"],
      body_form: "mobile_manipulator",
    },
    sources: [
      {
        key: "moxi-page",
        url: "https://www.diligentrobots.com/moxi",
        publisher: "Diligent Robotics",
        title: "Moxi: Hospital Robot created by Diligent Robotics",
        tier: "T2",
        fetch_mode: "full",
        what_to_copy: "The list after “Moxi helps hospitals run 24/7”, and the “More than automation” and “A.I. with heart” sections.",
      },
    ],
    claims: [
      {
        property: "deployment",
        value: "Hospitals: running supplies, delivering lab samples and medications, distributing PPE, for clinical staff",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "moxi-page",
            quote: "Moxi helps hospitals run 24/7 by assisting clinical staff with non-patient-facing tasks like:",
          },
          {
            source: "moxi-page",
            quote: "Delivering lab samples",
          },
          {
            source: "moxi-page",
            quote: "Delivering medications",
          },
        ],
      },
      {
        property: "capability",
        value: "Grabs, pulls, opens and guides objects with its arm, without human help",
        evidence_class: "MD",
        confidence: "medium",
        capability_status: "claimed",
        capability_class: "manipulation",
        quotes: [
          {
            source: "moxi-page",
            quote: "Mobile manipulation: Moxi can grab, pull, open and guide objects, with no human assistance",
          },
        ],
      },
      {
        property: "capability",
        value: "Opens elevators and doors on its own and avoids people and objects in hallways",
        evidence_class: "MD",
        confidence: "medium",
        capability_status: "claimed",
        capability_class: "autonomous-navigation",
        quotes: [
          {
            source: "moxi-page",
            quote: "opens elevators and doors on its own",
          },
        ],
      },
      {
        property: "autonomy",
        value: "The maker says Moxi completes tasks end to end on its own, working alongside staff",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "moxi-page",
            quote: "Autonomous: Completes tasks end-to-end",
          },
          {
            source: "moxi-page",
            quote: "Teammate: Works side-by-side with staff",
          },
        ],
      },
      {
        property: "software",
        value: "Staff can add new tasks in software; it learns from staff (human-guided learning)",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "moxi-page",
            quote: "Moxi’s software means it’s simple to dynamically add new activities as your staff’s needs change.",
          },
          {
            source: "moxi-page",
            quote: "Human-guided learning: The more your staff uses Moxi, the more Moxi learns and adapts to your environment and way of doing things",
          },
        ],
      },
    ],
  },
  {
    format: "profile-draft-v1",
    prepared_on: "2026-12-20",
    notes: [
      "Several figures depend on the configuration chosen (arms, base, batteries). Keep the values as ranges, as the page gives them.",
    ],
    entity: {
      canonical_name: "TIAGo",
      slug: "pal-tiago",
      deployment_status_code: "commercially_available",
      summary: "TIAGo is a mobile manipulator made by PAL Robotics for research: a wheeled base with a lifting torso, a head with sensors and up to two arms.",
      non_affiliation_name: "PAL Robotics",
      categories: ["research"],
      body_form: "mobile_manipulator",
    },
    sources: [
      {
        key: "tiago-page",
        url: "https://pal-robotics.com/robot/tiago/",
        publisher: "PAL Robotics",
        title: "TIAGo | Mobile Manipulator Robot",
        tier: "T2",
        fetch_mode: "full",
        what_to_copy: "The Features section and the SPECS list (Height, Arm Payload, Battery autonomy).",
      },
    ],
    claims: [
      {
        property: "height_m",
        value: "110 to 145 cm, depending on torso height",
        unit: "cm",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "tiago-page",
            quote: "110-145 cm",
            locator: "SPECS: Height",
          },
        ],
      },
      {
        property: "payload_kg",
        value: "3 kg per arm, without the end-effector",
        unit: "kg",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "tiago-page",
            quote: "3 Kg (without end-effector)",
            locator: "SPECS: Arm Payload",
          },
        ],
      },
      {
        property: "battery_life_h",
        value: "4 to 5 hours with one battery; 8 to 10 hours with two",
        unit: "h",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "tiago-page",
            quote: "4-5h (1 battery)/8-10h (2 batteries)",
            locator: "SPECS: Battery autonomy",
          },
        ],
      },
      {
        property: "degrees_of_freedom",
        value: "7 per arm; available with no arm, one or two",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "tiago-page",
            quote: "The 7 DoF arms is ideal for grasping objects",
          },
          {
            source: "tiago-page",
            quote: "TIAGo is available with no arms, or up to 2 arms.",
          },
        ],
      },
      {
        property: "capability",
        value: "Combines perception, navigation, manipulation and human-robot interaction",
        evidence_class: "MD",
        confidence: "medium",
        capability_status: "claimed",
        capability_class: "manipulation",
        quotes: [
          {
            source: "tiago-page",
            quote: "Combining perception, navigation, manipulation, and Human-Robot Interaction",
          },
        ],
      },
      {
        property: "capability",
        value: "Runs on ROS, with an open-source simulation",
        evidence_class: "MD",
        confidence: "medium",
        capability_status: "claimed",
        capability_class: "programmable-control",
        quotes: [
          {
            source: "tiago-page",
            quote: "Get started right away with TIAGo",
          },
          {
            source: "tiago-page",
            quote: "open source simulation",
          },
        ],
      },
      {
        property: "deployment",
        value: "Research labs and robotics competitions",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "tiago-page",
            quote: "Used in various competitions and research areas",
          },
        ],
      },
      {
        property: "software",
        value: "ROS (Robot Operating System) on Ubuntu LTS with a real-time OS; open-source simulation; ROS 2 announced",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "tiago-page",
            quote: "ROS based",
          },
          {
            source: "tiago-page",
            quote: "Ubuntu LTS, Real Time OS",
          },
          {
            source: "tiago-page",
            quote: "Get started right away with TIAGo’s open source simulation.",
          },
          {
            source: "tiago-page",
            quote: "Coming soon! TIAGo the mobile manipulator in ROS 2",
          },
        ],
      },
    ],
  },
  {
    format: "profile-draft-v1",
    prepared_on: "2026-12-20",
    notes: [
      "Battery figures use a decimal comma on the page (1,5h). Keep the value as written in the quote.",
    ],
    entity: {
      canonical_name: "TALOS",
      slug: "pal-talos",
      deployment_status_code: "commercially_available",
      summary: "TALOS is a full-size walking humanoid robot made by PAL Robotics for research, built to handle heavy tools.",
      non_affiliation_name: "PAL Robotics",
      categories: ["humanoid", "research"],
      body_form: "humanoid",
    },
    sources: [
      {
        key: "talos-page",
        url: "https://pal-robotics.com/robot/talos/",
        publisher: "PAL Robotics",
        title: "TALOS | High-Performance Humanoid Robot",
        tier: "T2",
        fetch_mode: "full",
        what_to_copy: "The sentence starting “A walking biped robot”, the payload paragraph and the SPECS list.",
      },
    ],
    claims: [
      {
        property: "height_m",
        value: "1.75 m",
        unit: "cm",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "talos-page",
            quote: "175 cm",
            locator: "SPECS: Height",
          },
        ],
      },
      {
        property: "mass_kg",
        value: "95 kg",
        unit: "kg",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "talos-page",
            quote: "95 kg",
            locator: "SPECS: Weight",
          },
        ],
      },
      {
        property: "payload_kg",
        value: "6 kg per arm, with the arm fully extended",
        unit: "kg",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "talos-page",
            quote: "6 Kg (arm stretched)",
            locator: "SPECS: Arm Payload",
          },
        ],
      },
      {
        property: "battery_life_h",
        value: "1.5 hours walking; 3 hours standing by",
        unit: "h",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "talos-page",
            quote: "1,5h (walking) / 3h (stand-by)",
            locator: "SPECS: Battery autonomy",
          },
        ],
      },
      {
        property: "capability",
        value: "Walks on two legs and lifts up to 6 kg with one arm fully extended",
        evidence_class: "MD",
        confidence: "medium",
        capability_status: "claimed",
        capability_class: "legged-locomotion",
        quotes: [
          {
            source: "talos-page",
            quote: "A walking biped robot capable of lifting objects up to 6 kg with one arm fully extended.",
          },
        ],
      },
      {
        property: "capability",
        value: "Fully developed in ROS and configurable",
        evidence_class: "MD",
        confidence: "medium",
        capability_status: "claimed",
        capability_class: "programmable-control",
        quotes: [
          {
            source: "talos-page",
            quote: "It is completely configurable, thanks to being fully developed in ROS.",
          },
        ],
      },
      {
        property: "software",
        value: "Fully developed in ROS, on Ubuntu LTS with a real-time OS; open simulation model; optional whole-body control software",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "talos-page",
            quote: "It is completely configurable, thanks to being fully developed in ROS.",
          },
          {
            source: "talos-page",
            quote: "Ubuntu LTS, Real Time OS",
          },
          {
            source: "talos-page",
            quote: "Speed your research with extra software: from Whole-Body Control to navigation, HRI skills or teleoperation.",
          },
        ],
      },
    ],
  },
  {
    format: "profile-draft-v1",
    prepared_on: "2026-12-31",
    notes: [
      "Status: the page's FAQ says US deliveries began in 2026 with friends and family of the 1X team, that developers follow from 2027, and then everyone. “Pilot” fits these first deliveries; orders still take a $200 deposit. Open the FAQ answer to check it: it is hidden until you click.",
      "The page gives height in feet and inches with curly quote marks, so height is left out. Weights are in pounds; the values give kilograms too.",
      "The page changed in December 2026. It no longer describes supervision by 1X experts, and its release notes say VR control is for users only, not remote operators. Don't carry the old wording over. Apply the autonomy rubric.",
    ],
    entity: {
      canonical_name: "NEO",
      slug: "1x-neo",
      deployment_status_code: "pilot",
      summary: "NEO is a humanoid home robot made by 1X Technologies, meant for household chores. The first robots went to people close to the company in 2026.",
      non_affiliation_name: "1X Technologies",
      categories: ["humanoid", "domestic"],
      body_form: "humanoid",
    },
    sources: [
      {
        key: "neo-page",
        url: "https://www.1x.tech/neo",
        publisher: "1X Technologies",
        title: "NEO Home Robot",
        tier: "T2",
        fetch_mode: "full",
        what_to_copy: "The Utility and Intelligence sections, the Hardware list (Weight, Lift, Carry, Speed, Battery), and the release notes on remote control.",
      },
    ],
    claims: [
      {
        property: "mass_kg",
        value: "66 lb (about 30 kg)",
        unit: "kg",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "neo-page",
            quote: "Weight 66 lbs",
            locator: "Hardware: Weight",
          },
        ],
      },
      {
        property: "payload_kg",
        value: "Lifts 154 lb (about 70 kg); carries 55 lb (about 25 kg)",
        unit: "kg",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "neo-page",
            quote: "Lift 154 lbs",
            locator: "Hardware: Lift, Carry",
          },
          {
            source: "neo-page",
            quote: "Carry 55 lbs",
          },
        ],
      },
      {
        property: "top_speed_m_s",
        value: "Walks at 1.4 m/s; runs at up to 6.2 m/s",
        unit: "m/s",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "neo-page",
            quote: "Walking speed 1.4 m/s",
            locator: "Hardware: Speed",
          },
          {
            source: "neo-page",
            quote: "Max run speed 6.2 m/s",
          },
        ],
      },
      {
        property: "battery_life_h",
        value: "4 hours (842 Wh battery)",
        unit: "h",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "neo-page",
            quote: "Run-time 4h",
            locator: "Hardware: Battery",
          },
          {
            source: "neo-page",
            quote: "842 Wh",
          },
        ],
      },
      {
        property: "autonomy",
        value: "Basic autonomy at first, meant to grow with use. Owners can also control it directly, with a gamepad, keyboard or VR headset",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "neo-page",
            quote: "NEO arrives with basic autonomy for early owners and grows in capability overtime.",
          },
          {
            source: "neo-page",
            quote: "Direct remote control interface supporting gamepad and keyboard driving",
          },
          {
            source: "neo-page",
            quote: "Available for users only (not remote operators)",
          },
        ],
      },
      {
        property: "deployment",
        value: "Homes: chores scheduled by the owner",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "neo-page",
            quote: "Give your NEO a list of chores, schedule a time you want them done",
          },
        ],
      },
      {
        property: "capability",
        value: "Soft body and tendon-driven joints designed for safe contact in the home",
        evidence_class: "MD",
        confidence: "medium",
        capability_status: "claimed",
        capability_class: "manipulation",
        quotes: [
          {
            source: "neo-page",
            quote: "Tendon-driven actuators create safe movements",
          },
          {
            source: "neo-page",
            quote: "Deformable 3D lattice wraps internal components for cushion",
          },
        ],
      },
      {
        property: "software",
        value: "Redwood AI, 1X's generalist AI model, for learning tasks; a built-in large language model for conversation; a phone app and remote control by the owner",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "neo-page",
            quote: "NEO uses Redwood AI—1X’s Generalist AI model—for learning and repeating tasks.",
          },
          {
            source: "neo-page",
            quote: "Interaction with NEO is driven by its built-in large language model, capable of understanding, reasoning, and conversing.",
          },
          {
            source: "neo-page",
            quote: "Full immersive teleoperation integration using Meta Quest 3 hardware",
          },
        ],
      },
    ],
  },
  {
    format: "profile-draft-v1",
    prepared_on: "2026-12-20",
    notes: [
      "Status: checked 2026-12-31. The maker's production update (figure.ai/news/ramping-figure-03-production) says its robots go to its own research, data collection and commercial development; it does not offer them for sale. Trade press reports trials at a customer's plant: if you confirm one, use “Pilot”. Never “Commercially available” on today's sources.",
      "The figures on the page are in capitals (20KG, 1.2M/S). The quotes keep them as written.",
      "“All autonomously” is the maker's claim. Apply the autonomy rubric before approving it.",
    ],
    entity: {
      canonical_name: "Figure 03",
      slug: "figure-03",
      deployment_status_code: "status_unclear",
      summary: "Figure 03 is a humanoid robot made by Figure AI, presented for household tasks such as laundry, cleaning and dishes, driven by the maker's AI system Helix.",
      non_affiliation_name: "Figure AI",
      categories: ["humanoid", "domestic"],
      body_form: "humanoid",
    },
    sources: [
      {
        key: "figure-page",
        url: "https://www.figure.ai/figure",
        publisher: "Figure AI",
        title: "Figure 03 | Figure",
        tier: "T2",
        fetch_mode: "full",
        what_to_copy: "The sentence starting “Figure takes care of household tasks” and the figures under it (Height to System).",
      },
    ],
    claims: [
      {
        property: "payload_kg",
        value: "20 kg",
        unit: "kg",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "figure-page",
            quote: "Payload 20KG",
          },
        ],
      },
      {
        property: "mass_kg",
        value: "61 kg",
        unit: "kg",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "figure-page",
            quote: "Weight 61KG",
          },
        ],
      },
      {
        property: "battery_life_h",
        value: "5 hours",
        unit: "h",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "figure-page",
            quote: "Runtime 5HR",
          },
        ],
      },
      {
        property: "top_speed_m_s",
        value: "1.2 m/s",
        unit: "m/s",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "figure-page",
            quote: "Speed 1.2M/S",
          },
        ],
      },
      {
        property: "autonomy",
        value: "The maker says it does household tasks such as laundry, cleaning and dishes autonomously",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "figure-page",
            quote: "Figure takes care of household tasks like laundry, cleaning, and doing dishes, all autonomously.",
          },
        ],
      },
      {
        property: "deployment",
        value: "Moving from workplaces into homes, in the maker's words",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "figure-page",
            quote: "After meaningful progress in the workforce, Figure is now moving into the home",
          },
        ],
      },
      {
        property: "software",
        value: "Helix, Figure's own AI, which the maker says lets it learn and adapt to everyday life",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "figure-page",
            quote: "Helix, our AI, enables it to learn and adapt to everyday life",
          },
        ],
      },
    ],
  },
  {
    format: "profile-draft-v1",
    prepared_on: "2026-12-20",
    notes: [
      "Degrees of freedom are left out: the page gives 20-26 in one place and 26-40 in its table, depending on version.",
      "Mass differs by version (about 27 kg for R1 AIR, about 29 kg otherwise); the claim uses the headline figure.",
    ],
    entity: {
      canonical_name: "R1",
      slug: "unitree-r1",
      model: "R1",
      deployment_status_code: "commercially_available",
      summary: "R1 is a small, light humanoid robot made by Unitree Robotics, sold from $4,900 with open interfaces for developers.",
      non_affiliation_name: "Unitree Robotics",
      categories: ["humanoid", "research"],
      body_form: "humanoid",
    },
    sources: [
      {
        key: "r1-page",
        url: "https://www.unitree.com/R1",
        publisher: "Unitree Robotics",
        title: "Unitree R1 | Unitree Robotics",
        tier: "T2",
        fetch_mode: "full",
        what_to_copy: "The lines under “Unitree R1”, “Lightweight structure, easy maintenance” and the parameter table (dimensions, weight).",
      },
    ],
    claims: [
      {
        property: "mass_kg",
        value: "About 29 kg (about 27 kg for R1 AIR)",
        unit: "kg",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "r1-page",
            quote: "ultra-lightweight at about 29kg",
          },
        ],
      },
      {
        property: "height_m",
        value: "1.23 m standing (1230 x 357 x 190 mm)",
        unit: "mm",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "r1-page",
            quote: "1230x357x190mm",
            locator: "Parameters: Height, Width and Thickness (Stand)",
          },
        ],
      },
      {
        property: "capability",
        value: "Open control interfaces for joints and sensors, with support for common simulators",
        evidence_class: "MD",
        confidence: "medium",
        capability_status: "claimed",
        capability_class: "programmable-control",
        quotes: [
          {
            source: "r1-page",
            quote: "Fully open control interfaces for joints and sensors, with support for mainstream simulation platforms",
          },
        ],
      },
      {
        property: "capability",
        value: "A large multimodal model for voice and images is built in",
        evidence_class: "MD",
        confidence: "medium",
        capability_status: "claimed",
        capability_class: "autonomous-operation",
        quotes: [
          {
            source: "r1-page",
            quote: "Integrated with a Large Multimodal Model for voice and images",
          },
        ],
      },
      {
        property: "deployment",
        value: "On sale; price from $4,900 before tax and shipping",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "r1-page",
            quote: "Price from $4,900",
          },
        ],
      },
      {
        property: "software",
        value: "A large multimodal model for voice and images; open control interfaces and support for simulation platforms; over-the-air updates",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "r1-page",
            quote: "Integrated with a Large Multimodal Model for voice and images",
          },
          {
            source: "r1-page",
            quote: "Fully open control interfaces for joints and sensors, with support for mainstream simulation platforms",
          },
          {
            source: "r1-page",
            quote: "Continuous OTA Software Upgrade and Update",
          },
        ],
      },
    ],
  },
  {
    format: "profile-draft-v1",
    prepared_on: "2026-12-20",
    notes: [
      "Status: the maker's announcement of 17 November 2025 (on prnewswire.com) says mass production and delivery have begun and names orders. Checked 2026-12-31. Add it as a source (T3). The specification table on the product page is an image.",
      "“World's first” claims on the page are left out: they are the maker's marketing and cannot be checked here.",
    ],
    entity: {
      canonical_name: "Walker S2",
      slug: "ubtech-walker-s2",
      deployment_status_code: "commercially_available",
      summary: "Walker S2 is an industrial humanoid robot made by UBTECH Robotics for factory work, able to swap its own battery.",
      non_affiliation_name: "UBTECH Robotics",
      categories: ["humanoid", "industrial"],
      body_form: "humanoid",
    },
    sources: [
      {
        key: "walker-page",
        url: "https://www.ubtrobot.com/en/humanoid/products/walker-s2",
        publisher: "UBTECH Robotics",
        title: "UBTECH Walker S2 Humanoid Robot | Autonomous Battery Swapping for Mass Production Delivery",
        tier: "T2",
        fetch_mode: "full",
        what_to_copy: "The paragraphs under “Autonomous Battery Swapping”, “Bend Free and Work Faster” and “Deep Squat and Stoop Lifting”.",
      },
    ],
    claims: [
      {
        property: "payload_kg",
        value: "15 kg, within a working range from the floor to 1.8 m",
        unit: "kg",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "walker-page",
            quote: "handle 15kg payload within 0-1.8 meters workspace",
          },
        ],
      },
      {
        property: "capability",
        value: "Swaps its own battery in under 3 minutes, for continuous operation",
        evidence_class: "MD",
        confidence: "medium",
        capability_status: "claimed",
        capability_class: "autonomous-operation",
        quotes: [
          {
            source: "walker-page",
            quote: "Walker S2 is able to swap battery autonomously within 3 minutes.",
          },
        ],
      },
      {
        property: "capability",
        value: "Bends at the waist to lift from the floor and reach further",
        evidence_class: "MD",
        confidence: "medium",
        capability_status: "claimed",
        capability_class: "load-handling",
        quotes: [
          {
            source: "walker-page",
            quote: "Walker S2 can lift 15kg payload and reach",
          },
        ],
      },
      {
        property: "capability",
        value: "Sees depth with two colour cameras in its head (stereo vision)",
        evidence_class: "MD",
        confidence: "medium",
        capability_status: "claimed",
        capability_class: "sensing-inspection",
        quotes: [
          {
            source: "walker-page",
            quote: "The pure RGB binocular stereo vision solution is built in Walker S2's head.",
          },
        ],
      },
      {
        property: "software",
        value: "BrainNet 2.0 and Co-Agents, UBTECH's dual-loop AI system; deep-learning stereo vision for depth",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "walker-page",
            quote: "\"BrainNet 2.0\" + Co-Agents Building the Dual-Loop AI System",
          },
          {
            source: "walker-page",
            quote: "The self-developed passive binocular vision system employs deep learning-based stereo depth estimation algorithms",
          },
        ],
      },
    ],
  },
  {
    format: "profile-draft-v1",
    prepared_on: "2026-12-20",
    notes: [
      "Flight time depends on the battery fitted; the claim uses the high-capacity battery figure.",
    ],
    entity: {
      canonical_name: "Elios 3",
      slug: "flyability-elios-3",
      deployment_status_code: "commercially_available",
      summary: "Elios 3 is a caged inspection drone made by Flyability for flying inside confined spaces such as tanks, boilers and mines, where satellite positioning does not work.",
      non_affiliation_name: "Flyability",
      categories: ["drones", "industrial"],
      body_form: "multirotor",
    },
    sources: [
      {
        key: "elios3-page",
        url: "https://www.flyability.com/elios-3",
        publisher: "Flyability",
        title: "Elios 3 - Insights beyond human reach",
        tier: "T2",
        fetch_mode: "full",
        what_to_copy: "The sections “Built for challenging indoor inspections”, “An indoor inspection drone”, the accessories list and the FAQ answers.",
      },
    ],
    claims: [
      {
        property: "battery_life_h",
        value: "Up to 17 minutes of flight with the high-capacity battery",
        unit: "min",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "elios3-page",
            quote: "17-min max flight time",
          },
        ],
      },
      {
        property: "capability",
        value: "Maps its surroundings and tracks its own position without satellite positioning (lidar, cameras and SLAM)",
        evidence_class: "MD",
        confidence: "medium",
        capability_status: "claimed",
        capability_class: "autonomous-navigation",
        quotes: [
          {
            source: "elios3-page",
            quote: "The Elios 3 confined-space drone is built for GPS-denied environments.",
          },
        ],
      },
      {
        property: "capability",
        value: "Survives collisions: a protective cage and reversing propellers let it recover and keep flying",
        evidence_class: "MD",
        confidence: "medium",
        capability_status: "claimed",
        capability_class: "sensing-inspection",
        quotes: [
          {
            source: "elios3-page",
            quote: "allowing the Elios 3 to recover from impact and continue operating",
          },
        ],
      },
      {
        property: "autonomy",
        value: "Flown by a pilot, with autonomy features that reduce the pilot's workload",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "elios3-page",
            quote: "By reducing pilot workload and reinforcing safety margins",
          },
        ],
      },
      {
        property: "deployment",
        value: "Indoor inspections of confined, cluttered, dark and dusty spaces, reducing the need for people to enter them",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "elios3-page",
            quote: "Confined, cluttered, dark, and dusty environments challenge traditional inspection methods",
          },
          {
            source: "elios3-page",
            quote: "The Elios 3 reduces the need for personnel to enter confined, elevated, or hazardous environments",
          },
        ],
      },
      {
        property: "software",
        value: "Cockpit App shows a live 3D point-cloud map in flight; Inspector software maps the data onto a 3D model",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "elios3-page",
            quote: "In flight, the Cockpit App displays the camera feed and a real-time, high-density point cloud map.",
          },
          {
            source: "elios3-page",
            quote: "Elios 3 extends the value of every inspection through Inspector, Flyability's software solution for you to visualize and analyze inspection data without any additional processing.",
          },
        ],
      },
    ],
  },
  {
    format: "profile-draft-v1",
    prepared_on: "2026-12-20",
    notes: [
      "Figures on the page carry footnote numbers (for example 300g3). The quotes stop before them.",
      "The object-sorting feature needs the app, and the page says performance may vary. That is entered as a limitation.",
    ],
    entity: {
      canonical_name: "Saros Z70",
      slug: "roborock-saros-z70",
      deployment_status_code: "commercially_available",
      summary: "Saros Z70 is a robot vacuum and mop made by Roborock with a folding arm that picks up small household items and moves them out of the way.",
      non_affiliation_name: "Roborock",
      categories: ["domestic"],
      body_form: "floor_cleaner",
    },
    sources: [
      {
        key: "saros-page",
        url: "https://us.roborock.com/pages/roborock-saros-z70",
        publisher: "Roborock",
        title: "Saros Z70 - Grasp the Future with Intelligence. | Roborock US Official Store",
        tier: "T2",
        fetch_mode: "full",
        what_to_copy: "The introduction, the OmniGrip paragraphs (“Sees, Thinks, and Acts”, “Powerful Yet Gentle”) and the suction section.",
      },
    ],
    claims: [
      {
        property: "capability",
        value: "A folding five-axis arm that moves obstacles out of the way while it cleans",
        evidence_class: "MD",
        confidence: "medium",
        capability_status: "claimed",
        capability_class: "manipulation",
        quotes: [
          {
            source: "saros-page",
            quote: "the first mass-produced robotic vacuum with a foldable five-axis mechanical arm",
          },
        ],
      },
      {
        property: "capability",
        value: "Recognises household items and puts them in set places, such as socks by the closet",
        evidence_class: "MD",
        confidence: "medium",
        capability_status: "claimed",
        capability_class: "manipulation",
        quotes: [
          {
            source: "saros-page",
            quote: "The Saros Z70 identifies and relocates household items to their designated spots, as programmed in its software.",
          },
        ],
      },
      {
        property: "payload_kg",
        value: "The arm will not lift items over 300 g (weight sensor)",
        unit: "g",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "saros-page",
            quote: "A built-in weight sensor prevents it from lifting items over a safe threshold (300g",
          },
        ],
      },
      {
        property: "limitation",
        value: "Sorting objects needs the app to be set up, and results vary with software and surroundings",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "saros-page",
            quote: "App connection and setup are required for the obstacle management feature.",
          },
        ],
      },
      {
        property: "deployment",
        value: "Homes: vacuuming and mopping hard floors and carpets",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "saros-page",
            quote: "lifts dirt, hair, and debris across surfaces like hardwood, tile, and carpets",
          },
        ],
      },
      {
        property: "software",
        value: "Needs the Roborock app to work; Matter smart-home support promised in an over-the-air update",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "saros-page",
            quote: "Use of this product requires the Roborock app.",
          },
          {
            source: "saros-page",
            quote: "The Matter protocol will be available on Saros Z70 through an upcoming OTA.",
          },
        ],
      },
    ],
  },
  {
    format: "profile-draft-v1",
    prepared_on: "2026-12-20",
    notes: [
      "LaserWeeder is pulled by a tractor rather than driving itself, so its body form is “Other”.",
      "Yield and cost figures on the page are left out: they are the maker's sales claims. The third-party study quoted there should be entered from the study itself, not from this page.",
      "The safety warning is entered as a limitation, word for word.",
    ],
    entity: {
      canonical_name: "LaserWeeder G2",
      slug: "carbon-robotics-laserweeder-g2",
      deployment_status_code: "commercially_available",
      summary: "LaserWeeder G2 is a farm implement made by Carbon Robotics. Pulled by a tractor, it uses cameras and AI to find weeds among crops and kills them with lasers, without herbicides.",
      non_affiliation_name: "Carbon Robotics",
      categories: ["agricultural"],
      body_form: "towed_implement",
    },
    sources: [
      {
        key: "laserweeder-page",
        url: "https://carbonrobotics.com/laserweeder-g2",
        publisher: "Carbon Robotics",
        title: "LaserWeeder G2: Boost Crop Yields and Cut Weed Control Costs",
        tier: "T2",
        fetch_mode: "full",
        what_to_copy: "The weeding module list (lasers, cameras, shoot width), the sentence with “Available in sizes” and the laser safety warning.",
      },
      {
        key: "lw-carbon-ai",
        url: "https://carbonrobotics.com/carbon-ai",
        publisher: "Carbon Robotics",
        title: "Carbon AI — Carbon Robotics",
        tier: "T2",
        fetch_mode: "full",
        what_to_copy: "The Large Plant Model and Plant Profiles sections.",
      },
    ],
    claims: [
      {
        property: "capability",
        value: "Each weeding module has two 240 W lasers and three high-resolution cameras",
        evidence_class: "MD",
        confidence: "medium",
        capability_status: "claimed",
        capability_class: "farm-work",
        quotes: [
          {
            source: "laserweeder-page",
            quote: "2 Powerful 240W Lasers",
          },
          {
            source: "laserweeder-page",
            quote: "3 High-Resolution Cameras",
          },
        ],
      },
      {
        property: "capability",
        value: "Weeds without herbicides or mechanical cultivation, without disturbing soil or crop",
        evidence_class: "MD",
        confidence: "medium",
        capability_status: "claimed",
        capability_class: "farm-work",
        quotes: [
          {
            source: "laserweeder-page",
            quote: "all without herbicides or mechanical cultivation",
          },
          {
            source: "laserweeder-page",
            quote: "No soil disruption or root damage",
          },
        ],
      },
      {
        property: "deployment",
        value: "Farms; sold in working widths from 8 ft to 40 ft",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "laserweeder-page",
            quote: "Available in sizes from 8ft to 40ft.",
          },
        ],
      },
      {
        property: "limitation",
        value: "Class 4 laser product: invisible laser radiation; avoid eye or skin exposure",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "laserweeder-page",
            quote: "Class 4 Laser Product",
          },
          {
            source: "laserweeder-page",
            quote: "Invisible laser radiation. Avoid eye or skin exposure to direct or scattered radiation.",
          },
        ],
      },
      {
        property: "software",
        value: "Carbon AI, run by Carbon's Large Plant Model trained on 150 million labelled plants; updates reach machines in the field automatically",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "lw-carbon-ai",
            quote: "Carbon AI is powered by our Large Plant Model (LPM)",
          },
          {
            source: "lw-carbon-ai",
            quote: "Trained on 150 million labeled plants",
          },
          {
            source: "lw-carbon-ai",
            quote: "Model improvements are deployed to all LaserWeeders in the field automatically.",
          },
        ],
      },
    ],
  },
  {
    format: "profile-draft-v1",
    prepared_on: "2026-12-20",
    notes: [
      "The maker's product page shows nothing readable without a browser, so this uses the maker's own wiki (manual) and its press release.",
      "The wiki covers Gen 1 and Gen 2 (61 movements in Gen 2). The press release is from December 2021; check with the maker's site that Ameca can still be bought or rented before keeping “Commercially available”.",
      "Ameca stands on a weighted base and does not walk: keep the limitation claim.",
    ],
    entity: {
      canonical_name: "Ameca",
      slug: "engineered-arts-ameca",
      deployment_status_code: "commercially_available",
      summary: "Ameca is a humanoid robot made by Engineered Arts for human-robot interaction, known for its expressive face. It stands on a fixed base and is sold or rented, mainly for research, exhibitions and events.",
      non_affiliation_name: "Engineered Arts",
      categories: ["humanoid", "research"],
      body_form: "humanoid",
    },
    sources: [
      {
        key: "ameca-wiki",
        url: "https://wiki.engineeredarts.co.uk/Ameca",
        publisher: "Engineered Arts",
        title: "Ameca - Engineered Arts Wiki",
        tier: "T2",
        fetch_mode: "full",
        what_to_copy: "The Overview, “Degrees of movement”, “Installation requirements”, “Mounting” and “Programming” sections.",
      },
      {
        key: "ameca-release",
        url: "https://www.roboticstomorrow.com/news/2021/12/06/engineered-arts-to-unveil-new-humanoid-robot-at-ces-2022/17923",
        publisher: "Robotics Tomorrow (Engineered Arts press release)",
        title: "Engineered Arts to Unveil New Humanoid Robot at CES 2022",
        tier: "T3",
        published_at: "2021-12-06",
        fetch_mode: "full",
        what_to_copy: "The paragraph starting “The Engineered Arts team can create any robot figure”.",
      },
    ],
    claims: [
      {
        property: "degrees_of_freedom",
        value: "61 articulated movements in the second generation (51 in the first)",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "ameca-wiki",
            quote: "There are 61 articulated movements in generation 2 Ameca, and 51 in generation 1 Ameca",
            locator: "Degrees of movement",
          },
        ],
      },
      {
        property: "limitation",
        value: "Does not walk: it is mounted on a weighted base",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "ameca-wiki",
            quote: "Ameca is mounted on supplied weighted base",
          },
        ],
      },
      {
        property: "limitation",
        value: "Indoor use only, at 10 to 30 °C; in public, needs a barrier between visitors and the robot or staff in attendance",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "ameca-wiki",
            quote: "Suitable for indoor use only.",
          },
          {
            source: "ameca-wiki",
            quote: "a barrier to prevent contact between visitors and Ameca",
          },
        ],
      },
      {
        property: "capability",
        value: "Programmable in Python, through an API, and controllable remotely",
        evidence_class: "MD",
        confidence: "medium",
        capability_status: "claimed",
        capability_class: "programmable-control",
        quotes: [
          {
            source: "ameca-wiki",
            quote: "The simplest way to program is using the built in Python IDE",
          },
          {
            source: "ameca-wiki",
            quote: "Ameca can also be controlled remotely",
          },
        ],
      },
      {
        property: "deployment",
        value: "A research platform for human-robot interaction",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "ameca-wiki",
            quote: "Ameca is a humanoid robot platform for human-robot interaction.",
          },
        ],
      },
      {
        property: "deployment",
        value: "Sold, or rented for events and showcases (maker's press release, 2021)",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "ameca-release",
            quote: "available for ownership or through an integrated end-to-end rental program for special limited engagements and showcases across the world",
          },
        ],
      },
      {
        property: "software",
        value: "Tritium, Engineered Arts' robot software (Tritium 3 for Gen 2, Tritium 2 for Gen 1), with a built-in Python editor",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "ameca-wiki",
            quote: "Ameca Gen 2 runs on our latest Tritium 3 robot software framework",
          },
          {
            source: "ameca-wiki",
            quote: "Ameca Gen 1 runs on our Tritium 2 robot software framework",
          },
          {
            source: "ameca-wiki",
            quote: "The simplest way to program is using the built in Python IDE",
          },
        ],
      },
    ],
  },
  {
    format: "profile-draft-v1",
    prepared_on: "2026-12-20",
    notes: [
      "The maker's product page shows nothing readable without a browser, so this uses Fourier's own support documentation and its launch press release (6 August 2025).",
      "Status: the press release unveils GR-3 and the documentation describes the product, but neither says it can be ordered or names where it works. “Status unclear” until a source shows sales or deployments.",
      "Care work (mobility support, rehabilitation) is a future aim in the maker's words, so it is entered as a target, not a capability.",
    ],
    entity: {
      canonical_name: "GR-3",
      slug: "fourier-gr-3",
      deployment_status_code: "status_unclear",
      summary: "GR-3 is a full-size humanoid robot made by Fourier, designed as a social companion with a soft outer shell. The maker aims to extend it to assistive care.",
      non_affiliation_name: "Fourier",
      categories: ["humanoid"],
      body_form: "humanoid",
    },
    sources: [
      {
        key: "gr3-docs",
        url: "https://support-old.fftai.com/en/docs/GR-X-Humanoid-Robot/GR3/GR-3_Introduction/",
        publisher: "Fourier",
        tier: "T2",
        fetch_mode: "full",
        what_to_copy: "“About GR-3”, “Product Composition” and the parameter tables (weight, walking speed, hand load, battery).",
      },
      {
        key: "gr3-release",
        url: "https://technode.global/prnasia/meet-gr-3-beyond-function-designed-to-care-fourier-to-unveil-its-first-care-centric-humanoid/",
        publisher: "TechNode Global (Fourier press release via PR Newswire)",
        title: "Meet GR-3: Beyond Function, Designed to Care. Fourier to Unveil Its First Care-Centric Humanoid",
        tier: "T3",
        published_at: "2025-08-06",
        fetch_mode: "full",
        what_to_copy: "The paragraphs on the two roles of the Care-bot, the battery system and the tactile sensors.",
      },
    ],
    claims: [
      {
        property: "height_m",
        value: "1.65 m",
        unit: "cm",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "gr3-docs",
            quote: "GR-3 stands 165cm tall",
          },
        ],
      },
      {
        property: "mass_kg",
        value: "About 71 kg",
        unit: "kg",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "gr3-docs",
            quote: "weighs 71kg",
          },
        ],
      },
      {
        property: "degrees_of_freedom",
        value: "Up to 55: 2 in the head, 3 in the waist, 7 per arm, 6 per leg, and 6 or 12 per hand",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "gr3-docs",
            quote: "Its whole body is equipped with up to 55 degrees of freedom",
          },
          {
            source: "gr3-docs",
            quote: "Under standard configuration, equipped with 6-DOF dexterous hands; 12-DOF dexterous hands are optionally available",
          },
        ],
      },
      {
        property: "top_speed_m_s",
        value: "Walks at 6.1 km/h (about 1.7 m/s)",
        unit: "km/h",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "gr3-docs",
            quote: "Walking Speed 6.1km/h",
            locator: "Performance Parameters",
          },
        ],
      },
      {
        property: "payload_kg",
        value: "Up to 3 kg per hand",
        unit: "kg",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "gr3-docs",
            quote: "single-hand load capacity of up to 3 kilograms",
          },
        ],
      },
      {
        property: "capability",
        value: "Hot-swappable batteries for operation around the clock (maker's claim)",
        evidence_class: "MD",
        confidence: "medium",
        capability_status: "claimed",
        capability_class: "autonomous-operation",
        quotes: [
          {
            source: "gr3-release",
            quote: "Equipped with a hot-swappable battery system and intelligent power management, GR-3 supports uninterrupted, around-the-clock operation in real-world environments.",
          },
        ],
      },
      {
        property: "capability",
        value: "Senses touch with 31 pressure sensors, and sees and hears people to respond to them",
        evidence_class: "MD",
        confidence: "medium",
        capability_status: "claimed",
        capability_class: "sensing-inspection",
        quotes: [
          {
            source: "gr3-release",
            quote: "Thirty-one distributed pressure sensors enable real-time touch detection.",
          },
        ],
      },
      {
        property: "deployment",
        value: "Designed as a social companion in public settings, for example as a service assistant or a companion for older adults",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "gr3-release",
            quote: "As a social companion, GR-3 is designed to engage with people in public settings.",
          },
          {
            source: "gr3-release",
            quote: "a responsive companion for older adults",
          },
        ],
      },
      {
        property: "capability",
        value: "Assistive care (mobility support, health monitoring, rehabilitation) is a future aim",
        evidence_class: "MD",
        confidence: "medium",
        capability_status: "target",
        capability_class: "manipulation",
        quotes: [
          {
            source: "gr3-release",
            quote: "In the future, GR-3 is expected to expand into assistive care.",
          },
        ],
      },
      {
        property: "software",
        value: "Fast rule-based reactions plus a large language model for conversation; client-server design for developers' algorithms and apps",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "gr3-release",
            quote: "rapid reflexive actions (“fast thinking”) via rule-based control and deep contextual understanding (“slow thinking”) powered by a large language model",
          },
          {
            source: "gr3-release",
            quote: "Its client-server architecture allows researchers, automation engineers and AI developers to get started quickly and tailor functions for real-world use.",
          },
        ],
      },
    ],
  },
  {
    format: "profile-draft-v1",
    prepared_on: "2026-12-20",
    notes: [
      "The maker's main product page shows almost no readable text without a browser, so this uses DJI's specifications page and its launch announcement (25 April 2024).",
      "DJI has since announced newer Agras models. Check on ag.dji.com that the T50 is still sold before keeping “Commercially available”.",
      "The specifications page title is in another language when copied automatically; type the title from your browser tab.",
      "Spraying area per hour is the maker's test figure under stated conditions; keep the conditions in the value.",
    ],
    entity: {
      canonical_name: "Agras T50",
      slug: "dji-agras-t50",
      deployment_status_code: "commercially_available",
      summary: "Agras T50 is a large crop-spraying and spreading drone made by DJI for farms, carrying up to 40 kg of liquid or 50 kg of granules.",
      non_affiliation_name: "DJI",
      categories: ["agricultural", "drones"],
      body_form: "multirotor",
    },
    sources: [
      {
        key: "t50-specs",
        url: "https://ag.dji.com/t50/specs",
        publisher: "DJI",
        tier: "T2",
        fetch_mode: "full",
        what_to_copy: "The Aircraft, Spray Tank, Spreading System and Phased Array Radar sections.",
      },
      {
        key: "t50-launch",
        url: "https://www.dji.com/uk/media-center/announcements/dji-agras-t50-and-t25-en",
        publisher: "DJI",
        title: "DJI Agras T50 and T25 Expand Aerial Crop Protection Capabilities - DJI United Kingdom",
        tier: "T3",
        published_at: "2024-04-25",
        fetch_mode: "full",
        what_to_copy: "The paragraphs on the T50, its radars, and the sentence on reservations.",
      },
    ],
    claims: [
      {
        property: "mass_kg",
        value: "39.9 kg without battery",
        unit: "kg",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "t50-specs",
            quote: "39.9 kg (excl. battery)",
            locator: "Aircraft: Weight",
          },
        ],
      },
      {
        property: "payload_kg",
        value: "40 kg for spraying (40 L tank); 50 kg for spreading (75 L tank)",
        unit: "kg",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "t50-specs",
            quote: "Operating Payload [1] 40 kg",
          },
          {
            source: "t50-specs",
            quote: "Spread Tank Internal Load [10] 50 kg",
          },
        ],
      },
      {
        property: "capability",
        value: "Senses obstacles and follows terrain with two phased-array radars and binocular vision",
        evidence_class: "MD",
        confidence: "medium",
        capability_status: "claimed",
        capability_class: "autonomous-navigation",
        quotes: [
          {
            source: "t50-launch",
            quote: "T50 features dual Active Phased Array Radars and binocular vision sensors.",
          },
          {
            source: "t50-launch",
            quote: "for intelligent obstacle sensing and bypassing, and Terrain Following over slopes",
          },
        ],
      },
      {
        property: "capability",
        value: "Sprays up to 21 hectares an hour in the maker's test (15 L/ha, 11 m width, 7 m/s, 3 m height)",
        evidence_class: "MD",
        confidence: "medium",
        capability_status: "claimed",
        capability_class: "farm-work",
        quotes: [
          {
            source: "t50-launch",
            quote: "which enables efficient spraying of up to 50 acres (21 hectares) per hour",
          },
          {
            source: "t50-launch",
            quote: "Flight parameters for this test: Dosage of 15 L/ha, spraying width of 11 m, flight speed of 7 m/s, and height of 3 m.",
          },
        ],
      },
      {
        property: "deployment",
        value: "Larger-scale farms: spraying crops and spreading fertiliser or seed",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "t50-launch",
            quote: "the T50 offers unmatched efficiency for larger-scale growing operations",
          },
        ],
      },
      {
        property: "deployment",
        value: "Sold through local authorised dealers; reservations opened on 25 April 2024",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "t50-launch",
            quote: "The Agras T50 and T25 can now be reserved starting April 25. Interested buyers can get pricing from local authorized DJI Agriculture dealers.",
          },
        ],
      },
      {
        property: "software",
        value: "DJI SmartFarm app for planning, operations and records; the Agras app recommends payload limits",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "t50-launch",
            quote: "The DJI SmartFarm app streamlines daily drone operations for crop protection and plot management",
          },
          {
            source: "t50-specs",
            quote: "The DJI Agras app will intelligently recommend the payload weight limit",
          },
        ],
      },
    ],
  },
  {
    format: "profile-draft-v1",
    prepared_on: "2026-12-23",
    notes: [
      "Battery life depends on the edition: the page gives up to 70 minutes for Education and Professional, and lists 20 minutes with the smaller 2 Ah battery. Keep both.",
    ],
    entity: {
      canonical_name: "Booster K1",
      slug: "booster-k1",
      deployment_status_code: "commercially_available",
      summary:
        "Booster K1 is a small humanoid robot made by Booster Robotics for teaching, robot football and research. It is about 95 cm tall.",
      non_affiliation_name: "Booster Robotics",
      categories: ["research"],
      body_form: "humanoid",
    },
    sources: [
      {
        key: "booster-k1-page",
        url: "https://www.booster.tech/booster-k1",
        publisher: "Booster Robotics",
        title: "Booster K1 | Introductory Embodied Development Platform",
        tier: "T2",
        fetch_mode: "full",
        what_to_copy:
          "The specifications list, and the passages on battery, movement and software.",
      },
    ],
    claims: [
      {
        property: "height_m",
        value: "About 95 cm, standing",
        unit: "cm",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "booster-k1-page",
            quote: "Height (standing): ~95 cm",
            locator: "Specifications",
          },
        ],
      },
      {
        property: "mass_kg",
        value: "About 19.5 kg",
        unit: "kg",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "booster-k1-page",
            quote: "Weight: ~19.5 kg",
            locator: "Specifications",
          },
        ],
      },
      {
        property: "degrees_of_freedom",
        value: "22",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "booster-k1-page",
            quote: "Total DoFs: 22",
            locator: "Specifications",
          },
        ],
      },
      {
        property: "top_speed_m_s",
        value: "Up to 2 m/s, walking",
        unit: "m/s",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "booster-k1-page",
            quote: "with walking speeds of up to 2 m/s",
          },
        ],
      },
      {
        property: "battery_life_h",
        value:
          "Up to 70 minutes of walking with the 5 Ah battery (Education and Professional); 20 minutes at 1.1 m/s with the 2 Ah battery",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "booster-k1-page",
            quote: "equipped with a 5Ah battery, delivering up to 70 minutes of walking runtime",
          },
          {
            source: "booster-k1-page",
            quote: "Battery capacity: 2 Ah Battery life: 20 min (walking at 1.1 m/s)",
          },
        ],
      },
      {
        property: "capability",
        value: "Recovers its balance when pushed, and gets back up by itself after a fall",
        evidence_class: "MD",
        confidence: "medium",
        capability_status: "claimed",
        capability_class: "legged-locomotion",
        quotes: [
          {
            source: "booster-k1-page",
            quote:
              "K1 actively adjusts its posture to recover balance. If knocked down, it can get back up autonomously and keep moving.",
          },
        ],
      },
      {
        property: "deployment",
        value: "Classrooms, competitions and laboratories",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "booster-k1-page",
            quote: "Whether in the classroom, on the competition field, or in the lab",
          },
        ],
      },
      {
        property: "software",
        value:
          "Python and C++ SDK, an agent development framework, open-source simulation resources, and the Booster Studio development tool",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "booster-k1-page",
            quote:
              "SDK support for Python and C++, an Agent development framework, and open-source resources for simulation-based training",
          },
          {
            source: "booster-k1-page",
            quote:
              "From Agent development, simulation validation, and robot-state debugging to deployment on physical robots, Booster Studio brings the entire workflow together in one place.",
          },
        ],
      },
    ],
  },
  {
    format: "profile-draft-v1",
    prepared_on: "2026-12-23",
    notes: [
      "This is a separate product from TIAGo. The page also lists an optional second arm type; the figures here are for the standard arms.",
    ],
    entity: {
      canonical_name: "TIAGo Pro",
      slug: "pal-tiago-pro",
      deployment_status_code: "commercially_available",
      summary:
        "TIAGo Pro is a two-armed mobile manipulator made by PAL Robotics for research. It has a wheeled base that moves in any direction and a torso that lifts.",
      non_affiliation_name: "PAL Robotics",
      categories: ["research"],
      body_form: "mobile_manipulator",
    },
    sources: [
      {
        key: "pal-tiago-pro-page",
        url: "https://pal-robotics.com/robot/tiago-pro/",
        publisher: "PAL Robotics",
        title: "TIAGo Pro - Empowering Mobile Manipulation",
        tier: "T2",
        fetch_mode: "full",
        what_to_copy: "The specification tables for Arms, Software & Development, and Mobile Base.",
      },
    ],
    claims: [
      {
        property: "degrees_of_freedom",
        value: "7 in each of its two arms; 23 in total",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "pal-tiago-pro-page",
            quote: "Degrees of Freedom 2×7 DoF",
            locator: "Arms",
          },
          {
            source: "pal-tiago-pro-page",
            quote: "provides a total workspace of around 7m³ and 23 DoF",
          },
        ],
      },
      {
        property: "payload_kg",
        value: "3 kg per arm, without the end-effector",
        unit: "kg",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "pal-tiago-pro-page",
            quote: "Payload (per arm) 3 kg (excluding end-effector)",
            locator: "Arms",
          },
        ],
      },
      {
        property: "capability",
        value:
          "Reaches from floor level to raised surfaces, with a 92 cm vertical arm reach and a 35 cm torso lift",
        evidence_class: "MD",
        confidence: "medium",
        capability_status: "claimed",
        capability_class: "manipulation",
        quotes: [
          {
            source: "pal-tiago-pro-page",
            quote:
              "With a vertical arm reach of 92 cm and 35 cm torso lift, it can access both floor-level and elevated surfaces.",
          },
        ],
      },
      {
        property: "capability",
        value: "Open software that researchers can extend and experiment with",
        evidence_class: "MD",
        confidence: "medium",
        capability_status: "claimed",
        capability_class: "programmable-control",
        quotes: [
          {
            source: "pal-tiago-pro-page",
            quote:
              "Open source software architecture supports custom development, integration, and experimentation",
          },
        ],
      },
      {
        property: "deployment",
        value: "Research, including studies of how AI systems learn and act around people",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "pal-tiago-pro-page",
            quote:
              "TIAGo Pro enables researchers to explore how AI systems learn, act, and collaborate within human environments.",
          },
        ],
      },
      {
        property: "software",
        value:
          "Ubuntu LTS with a real-time kernel, ROS 2, MoveIt 2 and Nav2, and a Docker image with the PAL SDK",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "pal-tiago-pro-page",
            quote: "Ubuntu LTS 64-bits | PREEMPT-RT",
            locator: "Software & Development",
          },
          {
            source: "pal-tiago-pro-page",
            quote: "Middleware ROS 2",
            locator: "Software & Development",
          },
          {
            source: "pal-tiago-pro-page",
            quote: "MoveIt2",
          },
          {
            source: "pal-tiago-pro-page",
            quote: "Nav2",
          },
          {
            source: "pal-tiago-pro-page",
            quote: "Docker Image with PAL SDK",
          },
        ],
      },
    ],
  },
  {
    format: "profile-draft-v1",
    prepared_on: "2026-12-23",
    notes: [
      "Weight, joints and arm payload depend on the configuration. Keep them as ranges, as the page gives them.",
    ],
    entity: {
      canonical_name: "Kangaroo",
      slug: "pal-kangaroo",
      deployment_status_code: "commercially_available",
      summary:
        "Kangaroo is a two-legged humanoid research robot made by PAL Robotics for studying dynamic walking and robot learning.",
      non_affiliation_name: "PAL Robotics",
      categories: ["research"],
      body_form: "humanoid",
    },
    sources: [
      {
        key: "pal-kangaroo-page",
        url: "https://pal-robotics.com/robot/kangaroo/",
        publisher: "PAL Robotics",
        title: "Kangaroo | Biped Humanoid Robot for Locomotion Research",
        tier: "T2",
        fetch_mode: "full",
        what_to_copy:
          "The technical specifications (Hardware, Software & Development Tools, Arm Configurations).",
      },
    ],
    claims: [
      {
        property: "height_m",
        value: "1.60 m",
        unit: "m",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "pal-kangaroo-page",
            quote: "Height 1,60 m",
            locator: "Hardware",
          },
        ],
      },
      {
        property: "mass_kg",
        value: "50 to 65 kg, depending on configuration",
        unit: "kg",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "pal-kangaroo-page",
            quote: "Weight 50-65 kg",
            locator: "Hardware",
          },
        ],
      },
      {
        property: "degrees_of_freedom",
        value: "14 to 40, depending on configuration",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "pal-kangaroo-page",
            quote: "Total DoF 14-40 (Platform configuration)",
            locator: "Hardware",
          },
        ],
      },
      {
        property: "capability",
        value: "Light legs with low moving inertia, suited to highly dynamic movement",
        evidence_class: "MD",
        confidence: "medium",
        capability_status: "claimed",
        capability_class: "legged-locomotion",
        quotes: [
          {
            source: "pal-kangaroo-page",
            quote: "Low moving inertia in the legs and suitable for highly dynamic motions.",
          },
        ],
      },
      {
        property: "capability",
        value: "Joint-level force and torque control that researchers can experiment with",
        evidence_class: "MD",
        confidence: "medium",
        capability_status: "claimed",
        capability_class: "programmable-control",
        quotes: [
          {
            source: "pal-kangaroo-page",
            quote: "provides flexibility for experimenting with different control algorithms",
          },
        ],
      },
      {
        property: "deployment",
        value: "Research on dynamic walking, reinforcement learning and embodied AI",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "pal-kangaroo-page",
            quote:
              "KANGAROO is a must for your research on dynamic locomotion, reinforcement learning and embodied AI",
          },
        ],
      },
      {
        property: "software",
        value:
          "Ubuntu LTS, ROS 2 LTS and PAL OS, with ros2_control and a ROS 2 interface for C++ and Python",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "pal-kangaroo-page",
            quote: "Ubuntu LTS + ROS 2 LTS + PAL OS",
            locator: "OS and Middleware",
          },
          {
            source: "pal-kangaroo-page",
            quote: "Control Framework ros2_control",
            locator: "Software & Development Tools",
          },
          {
            source: "pal-kangaroo-page",
            quote: "ROS 2 API C++/Python",
          },
        ],
      },
    ],
  },
  {
    format: "profile-draft-v1",
    prepared_on: "2026-12-23",
    notes: [
      "The page now names this model UR20-1750 (1750 mm reach) and gives two payloads: 20 kg, and 25 kg extended. Keep both.",
    ],
    entity: {
      canonical_name: "UR20",
      slug: "universal-robots-ur20",
      deployment_status_code: "commercially_available",
      summary:
        "UR20 is a collaborative robot arm made by Universal Robots for factory tasks such as welding, machine tending and stacking pallets.",
      non_affiliation_name: "Universal Robots",
      categories: ["industrial"],
      body_form: "robot_arm",
    },
    sources: [
      {
        key: "universal-robots-ur20-page",
        url: "https://www.universal-robots.com/products/ur20-1750/",
        publisher: "Universal Robots",
        title: "UR20-1750",
        tier: "T2",
        fetch_mode: "full",
        what_to_copy:
          "The quick facts at the top (Payload, Reach, Maximum TCP speed, Weight) and the industries section.",
      },
    ],
    claims: [
      {
        property: "payload_kg",
        value: "20 kg; 25 kg extended payload",
        unit: "kg",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "universal-robots-ur20-page",
            quote: "Payload 20 kg (44.1 lbs)",
          },
          {
            source: "universal-robots-ur20-page",
            quote: "Extended payload 25 kg (55.1 lbs)",
          },
        ],
      },
      {
        property: "mass_kg",
        value: "64 kg",
        unit: "kg",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "universal-robots-ur20-page",
            quote: "Weight 64 kg (141.1 lbs)",
          },
        ],
      },
      {
        property: "reach_mm",
        value: "1750 mm",
        unit: "mm",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "universal-robots-ur20-page",
            quote: "Reach 1750 mm (68.9 in)",
          },
        ],
      },
      {
        property: "top_speed_m_s",
        value: "5 m/s at the tool",
        unit: "m/s",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "universal-robots-ur20-page",
            quote: "Maximum TCP speed 5 m/s",
          },
        ],
      },
      {
        property: "capability",
        value:
          "Moves heavier parts over long distances for welding, machine tending and palletising",
        evidence_class: "MD",
        confidence: "medium",
        capability_status: "claimed",
        capability_class: "load-handling",
        quotes: [
          {
            source: "universal-robots-ur20-page",
            quote:
              "Long-reach welding, machine tending, and palletizing; UR20 moves heavier parts faster across multi-station cells.",
          },
        ],
      },
      {
        property: "deployment",
        value: "Stacking pallets and handling materials over a long reach",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "universal-robots-ur20-page",
            quote: "Fast palletizing and material handling over extended reach",
          },
        ],
      },
      {
        property: "software",
        value: "PolyScope X, Universal Robots' control software",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "universal-robots-ur20-page",
            quote: "UR20 PolyScope X user manual",
          },
        ],
      },
    ],
  },
  {
    format: "profile-draft-v1",
    prepared_on: "2026-12-23",
    notes: [
      "The page describes the current version, UR3e-540, with the CB7 controller. Older UR3e arms use a different controller.",
    ],
    entity: {
      canonical_name: "UR3e",
      slug: "universal-robots-ur3e",
      deployment_status_code: "commercially_available",
      summary:
        "UR3e is a small collaborative robot arm made by Universal Robots for light, precise work such as screwdriving, finishing and assembly.",
      non_affiliation_name: "Universal Robots",
      categories: ["industrial"],
      body_form: "robot_arm",
    },
    sources: [
      {
        key: "universal-robots-ur3e-page",
        url: "https://www.universal-robots.com/products/ur3e-540/",
        publisher: "Universal Robots",
        title: "UR3e Collaborative Robot Arm | Universal Robots",
        tier: "T2",
        fetch_mode: "full",
        what_to_copy:
          "The quick facts at the top (Payload, Reach, Maximum TCP speed, Weight) and the paragraph under the name.",
      },
    ],
    claims: [
      {
        property: "payload_kg",
        value: "3 kg",
        unit: "kg",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "universal-robots-ur3e-page",
            quote: "Payload 3 kg (6.6 lbs)",
          },
        ],
      },
      {
        property: "mass_kg",
        value: "11.2 kg",
        unit: "kg",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "universal-robots-ur3e-page",
            quote: "Weight 11.2 kg (24.7 lbs)",
          },
        ],
      },
      {
        property: "reach_mm",
        value: "540 mm",
        unit: "mm",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "universal-robots-ur3e-page",
            quote: "3 kg payload with 540 mm reach, powered by CB7 controllers.",
          },
        ],
      },
      {
        property: "top_speed_m_s",
        value: "3 m/s at the tool",
        unit: "m/s",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "universal-robots-ur3e-page",
            quote: "Maximum TCP speed 3 m/s",
          },
        ],
      },
      {
        property: "capability",
        value:
          "Turns its last wrist joint without limit, for screwdriving, dispensing and polishing",
        evidence_class: "MD",
        confidence: "medium",
        capability_status: "claimed",
        capability_class: "manipulation",
        quotes: [
          {
            source: "universal-robots-ur3e-page",
            quote:
              "uninterrupted rotation for screwdriving, dispensing, polishing, and other spindle-based processes without forced stops or reversals",
          },
        ],
      },
      {
        property: "deployment",
        value: "Screwdriving, finishing and close-tolerance assembly",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "universal-robots-ur3e-page",
            quote:
              "wrist rotation still suits screw driving, finishing, and tight-tolerance assembly work.",
          },
        ],
      },
      {
        property: "software",
        value: "PolyScope X, Universal Robots' control software, on the CB7 controller",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "universal-robots-ur3e-page",
            quote: "Pairs with the CB7 controller and TP7 Core teach pendant to unlock PolyScope X",
          },
        ],
      },
    ],
  },
  {
    format: "profile-draft-v1",
    prepared_on: "2026-12-23",
    entity: {
      canonical_name: "UFACTORY Lite 6",
      slug: "ufactory-lite-6",
      deployment_status_code: "commercially_available",
      summary:
        "UFACTORY Lite 6 is a small desktop robot arm with six joints, made by UFACTORY for light automation, teaching and research.",
      non_affiliation_name: "UFACTORY",
      categories: ["research", "industrial"],
      body_form: "robot_arm",
    },
    sources: [
      {
        key: "ufactory-lite-6-page",
        url: "https://www.ufactory.cc/products/ufactory-lite-6",
        publisher: "UFACTORY",
        title: "UFACTORY Lite 6 Educational Cobot | Lightweight | Desktop Robotic Arm",
        tier: "T2",
        fetch_mode: "full",
        what_to_copy:
          "The technical data table (Payload, Reach, Degrees of freedom, Weight, Maximum TCP Speed) and the software passages.",
      },
    ],
    claims: [
      {
        property: "payload_kg",
        value: "600 g",
        unit: "g",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "ufactory-lite-6-page",
            quote: "Payload600 g",
          },
        ],
      },
      {
        property: "mass_kg",
        value: "8 kg",
        unit: "kg",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "ufactory-lite-6-page",
            quote: "Weight8 kg",
          },
        ],
      },
      {
        property: "reach_mm",
        value: "440 mm",
        unit: "mm",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "ufactory-lite-6-page",
            quote: "Reach440 mm",
          },
        ],
      },
      {
        property: "degrees_of_freedom",
        value: "6",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "ufactory-lite-6-page",
            quote: "Degrees of freedom6",
          },
        ],
      },
      {
        property: "top_speed_m_s",
        value: "0.5 m/s at the tool",
        unit: "m/s",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "ufactory-lite-6-page",
            quote: "Maximum TCP Speed0.5 m/s",
          },
        ],
      },
      {
        property: "safety",
        value: "Stops when it touches something unexpected",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "ufactory-lite-6-page",
            quote:
              "Built-in collision detection monitors for unexpected contact and triggers an automatic protective stop",
          },
        ],
      },
      {
        property: "capability",
        value: "Programmed by dragging blocks, by hand-guiding, or in code",
        evidence_class: "MD",
        confidence: "medium",
        capability_status: "claimed",
        capability_class: "programmable-control",
        quotes: [
          {
            source: "ufactory-lite-6-page",
            quote:
              "A drag-and-drop graphical interface, hand-guiding teaching and guided tutorials support fast deployment of automation tasks",
          },
        ],
      },
      {
        property: "deployment",
        value:
          "Desktop automation, robotics research and teaching; one customer uses two for assembling electrical parts",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "ufactory-lite-6-page",
            quote: "designed for desktop automation and robotics research",
          },
          {
            source: "ufactory-lite-6-page",
            quote:
              "Vulcan Electric Inc. deploys dual UFACTORY Lite 6 cobots on a collaborative assembly line",
          },
        ],
      },
      {
        property: "software",
        value:
          "UFACTORY Studio in a web browser; open-source Python and C++ SDKs; ROS and ROS 2 packages",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "ufactory-lite-6-page",
            quote: "UFACTORY Studio is accessible through any modern web browser on Mac or Windows",
          },
          {
            source: "ufactory-lite-6-page",
            quote:
              "Supports open-source Python and C++ SDKs, with ROS and ROS 2 packages included.",
          },
        ],
      },
    ],
  },
  {
    format: "profile-draft-v1",
    prepared_on: "2026-12-23",
    notes: [
      "The page gives two reach figures: 1149 mm in the specifications and 1000 mm in a picture caption. Reach is left out for that reason.",
    ],
    entity: {
      canonical_name: "Link 6",
      slug: "kinova-link-6",
      deployment_status_code: "commercially_available",
      summary:
        "Link 6 is a collaborative robot arm with six joints, made by Kinova for industrial automation such as machine tending.",
      non_affiliation_name: "Kinova",
      categories: ["industrial"],
      body_form: "robot_arm",
    },
    sources: [
      {
        key: "kinova-link-6-page",
        url: "https://www.kinovarobotics.com/product/link-6",
        publisher: "Kinova",
        title: "Link 6 Six-Axis Industrial Robot, Made in Quebec | Kinova",
        tier: "T2",
        fetch_mode: "full",
        what_to_copy:
          "The specifications (Degrees of freedom, Payload, Arm weight, speed) and the software passages.",
      },
    ],
    claims: [
      {
        property: "degrees_of_freedom",
        value: "6",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "kinova-link-6-page",
            quote: "Degrees of freedom 6",
          },
        ],
      },
      {
        property: "payload_kg",
        value: "6 kg over the full range, 200 mm from the wrist",
        unit: "kg",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "kinova-link-6-page",
            quote: "Payload (full-range, at 200 mm from wrist) 6.0 kg / 13.2 lb",
          },
        ],
      },
      {
        property: "mass_kg",
        value: "23.45 kg, with a 5 m cable; the controller is separate",
        unit: "kg",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "kinova-link-6-page",
            quote: "Arm weight (with 5 m cable) 23.45 kg / 51.7 lb",
          },
        ],
      },
      {
        property: "top_speed_m_s",
        value: "2 m/s",
        unit: "m/s",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "kinova-link-6-page",
            quote: "Maximum cartesian translation speed 2.0 m/s / 6.56 ft/s",
          },
        ],
      },
      {
        property: "capability",
        value: "Taught without programming experience",
        evidence_class: "MD",
        confidence: "medium",
        capability_status: "claimed",
        capability_class: "programmable-control",
        quotes: [
          {
            source: "kinova-link-6-page",
            quote:
              "Teaching is quick and easy, no previous programming knowledge or experience is required",
          },
        ],
      },
      {
        property: "deployment",
        value: "Tending CNC machines in factories",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "kinova-link-6-page",
            quote: "cobot is ideal for CNC machine tending applications.",
          },
        ],
      },
      {
        property: "software",
        value: "KINOVA KORTEX programming interface and API; works with ROS 2",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "kinova-link-6-page",
            quote: "KORTEX™ API v3.3.0 for Link 6",
          },
          {
            source: "kinova-link-6-page",
            quote:
              "With ROS 2 compatibility, Link 6 integrates seamlessly into modern robotics environments",
          },
        ],
      },
    ],
  },
  {
    format: "profile-draft-v1",
    prepared_on: "2026-12-23",
    notes: [
      "The page shows no price, shop or quote request for this robot, so its status is left as unclear. If you find the maker's sales page, add it as a source and change the status.",
      "This is a smaller, separate product from the Gen3.",
    ],
    entity: {
      canonical_name: "Gen3 lite",
      slug: "kinova-gen3-lite",
      deployment_status_code: "status_unclear",
      summary:
        "Gen3 lite is a small, light robot arm with six joints, made by Kinova for teaching, research and light handling tasks.",
      non_affiliation_name: "Kinova",
      categories: ["research"],
      body_form: "robot_arm",
    },
    sources: [
      {
        key: "kinova-gen3-lite-page",
        url: "https://www.kinovarobotics.com/product/gen3-lite-robots",
        publisher: "Kinova",
        title: "Gen3 lite Robotic Arm for Teaching and Research | Kinova",
        tier: "T2",
        fetch_mode: "full",
        what_to_copy:
          "The specifications (Degrees of freedom, Payload, Total weight, Maximum reach, Maximum speed) and the software passages.",
      },
    ],
    claims: [
      {
        property: "degrees_of_freedom",
        value: "6",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "kinova-gen3-lite-page",
            quote: "Degrees of freedom 6 DOF",
          },
        ],
      },
      {
        property: "payload_kg",
        value: "0.5 kg, mid-range and continuous",
        unit: "kg",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "kinova-gen3-lite-page",
            quote: "Payload (mid-range continuous) 0.5 kg / 1.1 lbs",
          },
        ],
      },
      {
        property: "mass_kg",
        value: "5.4 kg",
        unit: "kg",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "kinova-gen3-lite-page",
            quote: "Total weight 5.4 kg / 12 lbs",
          },
        ],
      },
      {
        property: "reach_mm",
        value: "760 mm",
        unit: "mm",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "kinova-gen3-lite-page",
            quote: "Maximum reach 760 mm",
          },
        ],
      },
      {
        property: "top_speed_m_s",
        value: "25 cm/s",
        unit: "cm/s",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "kinova-gen3-lite-page",
            quote: "Maximum speed 25 cm/s",
          },
        ],
      },
      {
        property: "capability",
        value: "Programmed for anything from simple grasping to complex handling",
        evidence_class: "MD",
        confidence: "medium",
        capability_status: "claimed",
        capability_class: "programmable-control",
        quotes: [
          {
            source: "kinova-gen3-lite-page",
            quote:
              "control your robot to perform everything from simple grasping tasks to programming more complex manipulation applications",
          },
        ],
      },
      {
        property: "limitation",
        value:
          "It has no mechanical brakes: if the power is cut, the arm falls, slowed only by friction",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "kinova-gen3-lite-page",
            quote:
              "There are no mechanical brakes in the actuators, so the robot falls on itself, only slowed down by internal friction.",
          },
        ],
      },
      {
        property: "deployment",
        value: "Light handling tasks, and academic teaching",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "kinova-gen3-lite-page",
            quote: "suited for professional academic-level education",
          },
          {
            source: "kinova-gen3-lite-page",
            quote: "professional-grade robotic arms to perform light manipulation tasks",
          },
        ],
      },
      {
        property: "software",
        value: "KINOVA KORTEX API; programmed in MATLAB, ROS, C++ and Python",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "kinova-gen3-lite-page",
            quote: "the Gen3 lite runs on the powerful and robust KINOVA KORTEX",
          },
          {
            source: "kinova-gen3-lite-page",
            quote: "applications in MATLAB, ROS, C++, and Python.",
          },
        ],
      },
    ],
  },
  {
    format: "profile-draft-v1",
    prepared_on: "2026-12-23",
    entity: {
      canonical_name: "Servi Plus",
      slug: "bear-robotics-servi-plus",
      deployment_status_code: "commercially_available",
      summary:
        "Servi Plus is a wheeled serving robot made by Bear Robotics. It carries food and dishes on trays in restaurants, working alongside staff.",
      non_affiliation_name: "Bear Robotics",
      categories: ["domestic"],
      body_form: "wheeled_delivery",
    },
    sources: [
      {
        key: "bear-robotics-servi-plus-page",
        url: "https://www.bearrobotics.ai/servi-plus",
        publisher: "Bear Robotics",
        title:
          "Servi Plus: Bear Robotics' Flagship AI Service Robot for Hospitality and Beyond — Bear Robotics",
        tier: "T2",
        fetch_mode: "full",
        what_to_copy:
          "The product specifications (Dimensions, Drive speed, Payload, Battery Life) and the passages on driving and fleets.",
      },
    ],
    claims: [
      {
        property: "payload_kg",
        value: "40 kg in total, 10 kg per tray",
        unit: "kg",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "bear-robotics-servi-plus-page",
            quote: "22 lb (10 kg) per tray, total 88 lb (40 kg)",
          },
        ],
      },
      {
        property: "height_m",
        value: "123 cm",
        unit: "cm",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "bear-robotics-servi-plus-page",
            quote: "Dimensions (W × D × H) 21 × 23 × 48 in (53.5 × 59 × 123 cm)",
          },
        ],
      },
      {
        property: "top_speed_m_s",
        value: "1.2 m/s",
        unit: "m/s",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "bear-robotics-servi-plus-page",
            quote: "Drive speed 0.1~1.2 m/s",
          },
        ],
      },
      {
        property: "battery_life_h",
        value: "10 to 12 hours",
        unit: "h",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "bear-robotics-servi-plus-page",
            quote: "Battery Life 10-12 hrs",
          },
        ],
      },
      {
        property: "capability",
        value:
          "Drives itself, detects obstacles all round and changes route when something is in the way",
        evidence_class: "MD",
        confidence: "medium",
        capability_status: "claimed",
        capability_class: "autonomous-navigation",
        quotes: [
          {
            source: "bear-robotics-servi-plus-page",
            quote:
              "this restaurant robot drives itself while detecting obstacles in all directions. If anything stands in its way, it reroutes in real time",
          },
        ],
      },
      {
        property: "capability",
        value: "Carries more than 16 main dishes, or up to 4 extra-large trays",
        evidence_class: "MD",
        confidence: "medium",
        capability_status: "claimed",
        capability_class: "load-handling",
        quotes: [
          {
            source: "bear-robotics-servi-plus-page",
            quote:
              "Servi Plus carries over 16 entrees up to 88 lbs at once, and up to 4 extra-large trays or 4 standard bus tubs.",
          },
        ],
      },
      {
        property: "deployment",
        value: "Restaurants, by subscription or purchase",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "bear-robotics-servi-plus-page",
            quote: "comprehensive set of subscription and purchase types",
          },
        ],
      },
      {
        property: "software",
        value: "A central control system that coordinates several robots",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "bear-robotics-servi-plus-page",
            quote:
              "Our centralized control system allows multi-robot orchestration with no deadlocks or congestion.",
          },
        ],
      },
    ],
  },
  {
    format: "profile-draft-v1",
    prepared_on: "2026-12-23",
    notes: [
      "Autonomous missions need the separate Husky AMP package with OutdoorNav. The base robot is a platform to build on.",
    ],
    entity: {
      canonical_name: "Husky A300",
      slug: "clearpath-husky-a300",
      deployment_status_code: "commercially_available",
      summary:
        "Husky A300 is a four-wheeled outdoor robot base made by Clearpath Robotics. Researchers and companies add their own sensors and arms to it.",
      non_affiliation_name: "Clearpath Robotics",
      categories: ["research"],
      body_form: "wheeled_field",
    },
    sources: [
      {
        key: "clearpath-husky-a300-page",
        url: "https://clearpathrobotics.com/husky-a300-unmanned-ground-vehicle-robot/",
        publisher: "Clearpath Robotics",
        title: "Husky A300 - Clearpath Robotics",
        tier: "T2",
        fetch_mode: "full",
        what_to_copy:
          "The tech specs (Size and Weight, Speed and Performance, ROS) and the opening paragraphs.",
      },
    ],
    claims: [
      {
        property: "mass_kg",
        value: "80 kg",
        unit: "kg",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "clearpath-husky-a300-page",
            quote: "Weight 80 kg (176 lbs)",
          },
        ],
      },
      {
        property: "payload_kg",
        value: "100 kg",
        unit: "kg",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "clearpath-husky-a300-page",
            quote: "Max Payload 100 kg (220 lb)",
          },
        ],
      },
      {
        property: "top_speed_m_s",
        value: "2 m/s",
        unit: "m/s",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "clearpath-husky-a300-page",
            quote: "Max Speed 2.0 m/s (4.4 mph)",
          },
        ],
      },
      {
        property: "battery_life_h",
        value: "8 hours as standard; 16 or 24 hours with larger batteries",
        unit: "h",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "clearpath-husky-a300-page",
            quote: "Standard: 8 Hours Upgraded: 16 Hours Extended: 24 Hours",
          },
        ],
      },
      {
        property: "terrain",
        value: "Rocky ground, hills, mud and sand, in bad weather",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "clearpath-husky-a300-page",
            quote:
              "rocky terrain, hills, mud, sand or inclement weather, Husky is up for the challenge.",
          },
        ],
      },
      {
        property: "capability",
        value: "Runs autonomous missions when fitted with the maker's Husky AMP package",
        evidence_class: "MD",
        confidence: "medium",
        capability_status: "claimed",
        capability_class: "autonomous-navigation",
        quotes: [
          {
            source: "clearpath-husky-a300-page",
            quote: "software, Husky AMP makes it easy to set up and deploy autonomous missions",
          },
        ],
      },
      {
        property: "deployment",
        value: "Robotics research and developing robots for industry",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "clearpath-husky-a300-page",
            quote:
              "designed to accelerate robotics research and streamline the development of robotic solutions in industry",
          },
        ],
      },
      {
        property: "software",
        value:
          "ROS 2 Jazzy, installed and set up; OutdoorNav autonomy software with the Husky AMP package",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "clearpath-husky-a300-page",
            quote: "ROS 2 Jazzy",
          },
          {
            source: "clearpath-husky-a300-page",
            quote: "Husky comes with ROS 2 installed and configured",
          },
        ],
      },
    ],
  },
  {
    format: "profile-draft-v1",
    prepared_on: "2026-12-23",
    entity: {
      canonical_name: "Jackal",
      slug: "clearpath-jackal",
      deployment_status_code: "commercially_available",
      summary:
        "Jackal is a small four-wheeled research robot made by Clearpath Robotics for field work.",
      non_affiliation_name: "Clearpath Robotics",
      categories: ["research"],
      body_form: "wheeled_field",
    },
    sources: [
      {
        key: "clearpath-jackal-page",
        url: "https://clearpathrobotics.com/jackal-small-unmanned-ground-vehicle/",
        publisher: "Clearpath Robotics",
        title: "Jackal UGV - Small Weatherproof Robot - Clearpath",
        tier: "T2",
        fetch_mode: "full",
        what_to_copy:
          "The tech specs (Size and Weight, Speed and Performance, Drivers and API) and the opening paragraph.",
      },
    ],
    claims: [
      {
        property: "mass_kg",
        value: "17 kg",
        unit: "kg",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "clearpath-jackal-page",
            quote: "Weight 17 kg (37 lbs)",
          },
        ],
      },
      {
        property: "payload_kg",
        value: "20 kg",
        unit: "kg",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "clearpath-jackal-page",
            quote: "Maximum Payload 20 kg (44 lbs)",
          },
        ],
      },
      {
        property: "top_speed_m_s",
        value: "2 m/s",
        unit: "m/s",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "clearpath-jackal-page",
            quote: "Max Speed 2.0 m/s (6.6 ft/s)",
          },
        ],
      },
      {
        property: "battery_life_h",
        value: "4 hours in basic use",
        unit: "h",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "clearpath-jackal-page",
            quote: "Run Time (Basic Usage) 4 hours",
          },
        ],
      },
      {
        property: "capability",
        value: "Has a computer, GPS and motion sensor built in, for driving itself",
        evidence_class: "MD",
        confidence: "medium",
        capability_status: "claimed",
        capability_class: "autonomous-navigation",
        quotes: [
          {
            source: "clearpath-jackal-page",
            quote:
              "It has an onboard computer, GPS and IMU fully integrated with ROS for out-of-the-box autonomous capability.",
          },
        ],
      },
      {
        property: "deployment",
        value: "Field robotics research",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "clearpath-jackal-page",
            quote: "Jackal is a small, fast, entry-level field robotics research platform.",
          },
        ],
      },
      {
        property: "software",
        value: "ROS 2 Jazzy, with an RViz interface and a Gazebo simulation model",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "clearpath-jackal-page",
            quote: "Drivers and API ROS 2 Jazzy",
          },
          {
            source: "clearpath-jackal-page",
            quote: "sync ROS with an RVIZ GUI and Gazebo model",
          },
        ],
      },
    ],
  },
  {
    format: "profile-draft-v1",
    prepared_on: "2026-12-23",
    notes: ["The working time depends on weather and workload: keep that in the wording."],
    entity: {
      canonical_name: "FarmDroid FD20",
      slug: "farmdroid-fd20",
      deployment_status_code: "commercially_available",
      summary:
        "FarmDroid FD20 is a solar-powered field robot made by FarmDroid. It sows seeds, remembers where each one is, and weeds around them.",
      non_affiliation_name: "FarmDroid",
      categories: ["agricultural"],
      body_form: "wheeled_field",
    },
    sources: [
      {
        key: "farmdroid-fd20-page",
        url: "https://farmdroid.com/products/farmdroid-fd20/",
        publisher: "FarmDroid",
        title: "FarmDroid FD20 | Autonomous Farming Robot for Precision Agriculture",
        tier: "T2",
        fetch_mode: "full",
        what_to_copy:
          "The quick facts (Weight, Daily capacity) and the passages on seeding, weeding, solar power and the app.",
      },
    ],
    claims: [
      {
        property: "mass_kg",
        value: "1250 kg with standard features",
        unit: "kg",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "farmdroid-fd20-page",
            quote: "Our lightweight farm robot, weighing only 1250 kg with standard features",
          },
        ],
      },
      {
        property: "battery_life_h",
        value:
          "18 to 24 hours of field work a day on solar power and batteries, depending on weather and workload",
        unit: "h",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "farmdroid-fd20-page",
            quote:
              "Depending on weather conditions and operational demands, this energy storage enables 18–24 hours of continuous field work.",
          },
        ],
      },
      {
        property: "working_speed",
        value: "950 metres an hour",
        unit: "m/h",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "farmdroid-fd20-page",
            quote:
              "Running at a steady pace of 950 metres per hour, the FD20 covers up to 6 hectares in a day.",
          },
        ],
      },
      {
        property: "capability",
        value: "Sows, then weeds between rows and between plants",
        evidence_class: "MD",
        confidence: "medium",
        capability_status: "claimed",
        capability_class: "farm-work",
        quotes: [
          {
            source: "farmdroid-fd20-page",
            quote:
              "marks the position of each plant at seeding and subsequently performs both inter-row weeding between rows and intra-row weeding between plants.",
          },
        ],
      },
      {
        property: "capability",
        value:
          "Works without constant monitoring; stops and tells the farmer if something is wrong",
        evidence_class: "MD",
        confidence: "medium",
        capability_status: "claimed",
        capability_class: "autonomous-operation",
        quotes: [
          {
            source: "farmdroid-fd20-page",
            quote:
              "operates completely on its own without the need for constant monitoring. In case of any deviations, the robot stops by itself and notifies the farmer",
          },
        ],
      },
      {
        property: "deployment",
        value: "More than 100 crops, including spinach, chicory, onion and cabbage",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "farmdroid-fd20-page",
            quote: "more than 100 crops including spinach, chicory, onion, cabbage, and more.",
          },
        ],
      },
      {
        property: "software",
        value: "FarmDroid app for setting up fields, following progress and getting notifications",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "farmdroid-fd20-page",
            quote:
              "Download the FarmDroid app where you can monitor the progress and get notifications.",
          },
        ],
      },
    ],
  },
  {
    format: "profile-draft-v1",
    prepared_on: "2026-12-23",
    notes: [
      "The maker's page offers a demo but shows no price. Checked 2026-12-31: a US reseller (robotlab.com/store/bellabot) sells and leases it with a price. Add that page as a source.",
    ],
    entity: {
      canonical_name: "BellaBot",
      slug: "pudu-bellabot",
      deployment_status_code: "commercially_available",
      summary:
        "BellaBot is a wheeled delivery robot with a cat-like face, made by Pudu Robotics. It carries dishes on trays in restaurants.",
      non_affiliation_name: "Pudu Robotics",
      categories: ["domestic"],
      body_form: "wheeled_delivery",
    },
    sources: [
      {
        key: "pudu-bellabot-page",
        url: "https://www.pudurobotics.com/en/products/bellabot",
        publisher: "Pudu Robotics",
        title:
          "BellaBot | Pudu Robotics' Original Cat Delivery & Engagement Robot for Restaurants and Retail",
        tier: "T2",
        fetch_mode: "full",
        what_to_copy:
          "The specifications (Machine Size, Battery Life, Load Capacity, Robot Weight, Safety) and the navigation passages.",
      },
    ],
    claims: [
      {
        property: "payload_kg",
        value: "40 kg in total, 10 kg per tray",
        unit: "kg",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "pudu-bellabot-page",
            quote: "Load Capacity Max 40 kg",
          },
        ],
      },
      {
        property: "mass_kg",
        value: "55 kg",
        unit: "kg",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "pudu-bellabot-page",
            quote: "Robot Weight 55 kg(121.25 pounds)",
          },
        ],
      },
      {
        property: "height_m",
        value: "129 cm",
        unit: "cm",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "pudu-bellabot-page",
            quote: "Machine Size 56.5*53.7*129 cm",
          },
        ],
      },
      {
        property: "top_speed_m_s",
        value: "0.5 to 1.2 m/s, adjustable",
        unit: "m/s",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "pudu-bellabot-page",
            quote: "Speed: 0.5-1.2 m/s (Adjustable)",
          },
        ],
      },
      {
        property: "battery_life_h",
        value: "13 hours without a load",
        unit: "h",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "pudu-bellabot-page",
            quote: "Battery Life 13h (None load)",
          },
        ],
      },
      {
        property: "capability",
        value: "Finds its way with a laser scanner or with cameras",
        evidence_class: "MD",
        confidence: "medium",
        capability_status: "claimed",
        capability_class: "autonomous-navigation",
        quotes: [
          {
            source: "pudu-bellabot-page",
            quote:
              "BellaBot supports both LiDAR and visual SLAM positioning and navigation to adapt to more scenarios.",
          },
        ],
      },
      {
        property: "capability",
        value: "Stops for obstacles at any angle, then moves away",
        evidence_class: "MD",
        confidence: "medium",
        capability_status: "claimed",
        capability_class: "autonomous-navigation",
        quotes: [
          {
            source: "pudu-bellabot-page",
            quote: "It can stop when it encounters obstacles at any angle and then move away.",
          },
        ],
      },
      {
        property: "deployment",
        value: "Stores, where staff call it from an app, a button or a watch",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "pudu-bellabot-page",
            quote:
              "Stores can use the PUDU Link APP, button call devices, 4G watches, and other flexible calling methods",
          },
        ],
      },
      {
        property: "software",
        value: "PUDU Link app for calling, monitoring and setting up the robots",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "pudu-bellabot-page",
            quote:
              "With the app, you can efficiently and conveniently call, monitor, configure, and view operational data of the robots.",
          },
        ],
      },
    ],
  },
  {
    format: "profile-draft-v1",
    prepared_on: "2026-12-23",
    notes: [
      "Checked 2026-12-31: the maker sells robot packages, with prices and a quote form, at furhatrobotics.com/get-furhat. Add that page as a source.",
    ],
    entity: {
      canonical_name: "Furhat",
      slug: "furhat-robot",
      deployment_status_code: "commercially_available",
      summary:
        "Furhat is a tabletop social robot made by Furhat Robotics: a head that turns, with a face projected onto a mask from inside. It is used to study and design conversations between people and robots.",
      non_affiliation_name: "Furhat Robotics",
      categories: ["research"],
      body_form: "other",
    },
    sources: [
      {
        key: "furhat-robot-page",
        url: "https://www.furhatrobotics.com/furhat-robot",
        publisher: "Furhat Robotics",
        title: "The Furhat Robot | Furhat Robotics",
        tier: "T2",
        fetch_mode: "full",
        what_to_copy:
          "Physical Dimensions, Motion Platform, and the passages on the face, the camera and the software tools.",
      },
    ],
    claims: [
      {
        property: "mass_kg",
        value: "3.5 kg",
        unit: "kg",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "furhat-robot-page",
            quote: "Robot Weight: 3.5 kg",
          },
        ],
      },
      {
        property: "height_m",
        value: "410 mm",
        unit: "mm",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "furhat-robot-page",
            quote: "410mm x 270mm x 240mm (HxWxD)",
          },
        ],
      },
      {
        property: "degrees_of_freedom",
        value: "3, in the neck",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "furhat-robot-page",
            quote: "3 Degrees Of Freedom (DOF) Pan/Tilt/Roll",
          },
        ],
      },
      {
        property: "capability",
        value: "Detects faces with a camera that has a 120-degree view",
        evidence_class: "MD",
        confidence: "medium",
        capability_status: "claimed",
        capability_class: "sensing-inspection",
        quotes: [
          {
            source: "furhat-robot-page",
            quote:
              "a 120 degree diagonal field-of-view camera that includes a highly accurate face detection engine",
          },
        ],
      },
      {
        property: "capability",
        value: "Changes its projected face to different ages, ethnicities and genders",
        evidence_class: "MD",
        confidence: "medium",
        capability_status: "claimed",
        capability_class: "programmable-control",
        quotes: [
          {
            source: "furhat-robot-page",
            quote: "to create a life-like and dynamic face of any age, ethnicity and gender.",
          },
        ],
      },
      {
        property: "deployment",
        value: "Academic research on how people and robots talk to each other",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "furhat-robot-page",
            quote: "Publications featuring Furhat from academic journals including ACM/IEEE HRI",
          },
        ],
      },
      {
        property: "software",
        value:
          "FurhatOS, a software development kit with a virtual robot, a realtime interface, and a conversation designer that uses large language models",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "furhat-robot-page",
            quote: "controllable from FurhatOS/Skills",
          },
          {
            source: "furhat-robot-page",
            quote:
              "Live-stream data between Furhat and your application, integrate custom AI models",
          },
          {
            source: "furhat-robot-page",
            quote: "A zero-code LLM-driven conversation designer",
          },
        ],
      },
    ],
  },
  {
    format: "profile-draft-v1",
    prepared_on: "2026-12-23",
    notes: [
      "Not the Stretch made by Boston Dynamics, which unloads boxes in warehouses. Keep the maker's name in the profile.",
    ],
    entity: {
      canonical_name: "Stretch 4",
      slug: "hello-robot-stretch-4",
      deployment_status_code: "commercially_available",
      summary:
        "Stretch 4 is a slim mobile robot with one extending arm, made by Hello Robot for homes, workplaces and research.",
      non_affiliation_name: "Hello Robot",
      categories: ["research", "domestic"],
      body_form: "mobile_manipulator",
    },
    sources: [
      {
        key: "hello-robot-stretch-4-page",
        url: "https://hello-robot.com/stretch-4/",
        publisher: "Hello Robot",
        title: "Stretch 4 - Hello Robot",
        tier: "T2",
        fetch_mode: "full",
        what_to_copy:
          "The specification list (Reach, Payload, Total Weight, Runtime, Height / Footprint) and Product Highlights.",
      },
    ],
    claims: [
      {
        property: "height_m",
        value: "160 cm",
        unit: "cm",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "hello-robot-stretch-4-page",
            quote: "160 cm Height / 45 cm Diameter",
          },
        ],
      },
      {
        property: "mass_kg",
        value: "46 kg; 33 kg with the ballast removed for transport",
        unit: "kg",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "hello-robot-stretch-4-page",
            quote: "Total Weight 46 kg / 33 kg ballast off for transport",
          },
        ],
      },
      {
        property: "payload_kg",
        value: "2.5 kg with the arm extended; 4 kg with it retracted",
        unit: "kg",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "hello-robot-stretch-4-page",
            quote: "Payload (Arm extended) 2.5 kg",
          },
          {
            source: "hello-robot-stretch-4-page",
            quote: "Payload (Arm retracted) 4 kg",
          },
        ],
      },
      {
        property: "battery_life_h",
        value: "8 hours with a light computing load",
        unit: "h",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "hello-robot-stretch-4-page",
            quote: "Runtime 8 hours (Light CPU load)",
          },
        ],
      },
      {
        property: "capability",
        value: "Reaches out 55 cm with its arm, plus 6 cm at the wrist",
        evidence_class: "MD",
        confidence: "medium",
        capability_status: "claimed",
        capability_class: "manipulation",
        quotes: [
          {
            source: "hello-robot-stretch-4-page",
            quote: "Reach 55 cm + 6 cm wrist",
          },
        ],
      },
      {
        property: "capability",
        value: "Maps its surroundings in 3D to find its way",
        evidence_class: "MD",
        confidence: "medium",
        capability_status: "claimed",
        capability_class: "autonomous-navigation",
        quotes: [
          {
            source: "hello-robot-stretch-4-page",
            quote: "Mapping & Navigation 02 3D SLAM",
          },
        ],
      },
      {
        property: "deployment",
        value: "Homes and workplaces",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "hello-robot-stretch-4-page",
            quote: "Open, friendly, and ready to work – in the home or the workplace.",
          },
        ],
      },
      {
        property: "software",
        value: "Open-source ROS 2 and Python development kit",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "hello-robot-stretch-4-page",
            quote: "Open source ROS 2 and Python SDK",
          },
        ],
      },
    ],
  },
  {
    format: "profile-draft-v1",
    prepared_on: "2026-12-23",
    entity: {
      canonical_name: "MiR250",
      slug: "mir-250",
      deployment_status_code: "commercially_available",
      summary:
        "MiR250 is a low, flat mobile robot made by Mobile Industrial Robots. It carries goods and moves carts and shelves inside factories and warehouses.",
      non_affiliation_name: "Mobile Industrial Robots",
      categories: ["industrial"],
      body_form: "other",
    },
    sources: [
      {
        key: "mir-250-page",
        url: "https://mobile-industrial-robots.com/products/robots/mir250",
        publisher: "Mobile Industrial Robots",
        title: "MiR250 - A more Flexible AMR",
        tier: "T2",
        fetch_mode: "full",
        what_to_copy:
          "The Small and powerful section, the efficiency section and the MiR Fleet section.",
      },
    ],
    claims: [
      {
        property: "payload_kg",
        value: "250 kg",
        unit: "kg",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "mir-250-page",
            quote: "it can effortlessly handle up to 250 kg, moving along at 2 meters per second.",
          },
        ],
      },
      {
        property: "top_speed_m_s",
        value: "2 m/s",
        unit: "m/s",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "mir-250-page",
            quote: "moving along at 2 meters per second.",
          },
        ],
      },
      {
        property: "height_m",
        value: "30 cm",
        unit: "cm",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "mir-250-page",
            quote:
              "has a small footprint of just 580 x 800 mm and stands at a mere 30 centimeters tall.",
          },
        ],
      },
      {
        property: "battery_life_h",
        value: "Up to 20 hours a day",
        unit: "h",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "mir-250-page",
            quote:
              "With the ability to run up to 20 hours a day without requiring constant supervision",
          },
        ],
      },
      {
        property: "capability",
        value: "Moves around busy workplaces and avoids obstacles",
        evidence_class: "MD",
        confidence: "medium",
        capability_status: "claimed",
        capability_class: "autonomous-navigation",
        quotes: [
          {
            source: "mir-250-page",
            quote: "navigating dynamic environments while avoiding obstacles",
          },
        ],
      },
      {
        property: "capability",
        value: "Finds, collects, moves and delivers carts, with the MiR Hook 250 add-on",
        evidence_class: "MD",
        confidence: "medium",
        capability_status: "claimed",
        capability_class: "load-handling",
        quotes: [
          {
            source: "mir-250-page",
            quote: "MiR Hook 250 Detect, pick-up, transport and deliver carts autonomously",
          },
        ],
      },
      {
        property: "deployment",
        value: "Moving materials in factories and warehouses; the maker names Denso as a user",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "mir-250-page",
            quote:
              "Whether you need to automate material handling in a factory or optimize internal logistics in a warehouse",
          },
          {
            source: "mir-250-page",
            quote: "Learn how Denso uses MiR250",
          },
        ],
      },
      {
        property: "software",
        value: "MiR Fleet, for controlling and monitoring several robots",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "mir-250-page",
            quote:
              "The MiR250 is fully compatible with MiR Fleet software, allowing you to control and monitor a fleet of MiR robots from a single interface.",
          },
        ],
      },
    ],
  },
  {
    format: "profile-draft-v1",
    prepared_on: "2026-12-23",
    notes: [
      "The maker's page shows no price. Checked 2026-12-31: a US distributor (airhydropower.com/mir1200-pallet-jack.html) offers quotes for it. Add that page as a source.",
    ],
    entity: {
      canonical_name: "MiR1200 Pallet Jack",
      slug: "mir-1200-pallet-jack",
      deployment_status_code: "commercially_available",
      summary:
        "MiR1200 Pallet Jack is a self-driving pallet truck made by Mobile Industrial Robots. It finds, lifts and delivers pallets in warehouses and factories.",
      non_affiliation_name: "Mobile Industrial Robots",
      categories: ["industrial"],
      body_form: "other",
    },
    sources: [
      {
        key: "mir-1200-pallet-jack-page",
        url: "https://mobile-industrial-robots.com/products/robots/mir1200-pallet-jack",
        publisher: "Mobile Industrial Robots",
        title: "MiR1200 Pallet Jack - Smarter Moves, Faster Results",
        tier: "T2",
        fetch_mode: "full",
        what_to_copy: "Quick facts (Max speed, Run time, Payload) and the paragraphs under them.",
      },
    ],
    claims: [
      {
        property: "payload_kg",
        value: "1200 kg",
        unit: "kg",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "mir-1200-pallet-jack-page",
            quote: "1200 kg Payload",
          },
        ],
      },
      {
        property: "top_speed_m_s",
        value: "1.5 m/s",
        unit: "m/s",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "mir-1200-pallet-jack-page",
            quote: "1.5 m/s Max speed",
          },
        ],
      },
      {
        property: "battery_life_h",
        value: "8 hours",
        unit: "h",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "mir-1200-pallet-jack-page",
            quote: "8 h Run time",
          },
        ],
      },
      {
        property: "capability",
        value: "Finds, picks up and delivers EU pallets by itself",
        evidence_class: "MD",
        confidence: "medium",
        capability_status: "claimed",
        capability_class: "load-handling",
        quotes: [
          {
            source: "mir-1200-pallet-jack-page",
            quote:
              "autonomously detecting, picking up, and delivering EU pallets weighing up to 1200 kg at speeds of up to 1.5 m/s.",
          },
        ],
      },
      {
        property: "capability",
        value: "Uses AI to recognise pallets, including shrink-wrapped ones",
        evidence_class: "MD",
        confidence: "medium",
        capability_status: "claimed",
        capability_class: "sensing-inspection",
        quotes: [
          {
            source: "mir-1200-pallet-jack-page",
            quote:
              "AI-based technology ensures rapid, accurate detection of pallets, including shrink-wrapped ones.",
          },
        ],
      },
      {
        property: "deployment",
        value:
          "Meant for busy logistics and production sites, in place of manual pallet trucks and forklifts",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "mir-1200-pallet-jack-page",
            quote:
              "dependable alternative to manual pallet jacks and forklifts, especially for companies seeking hands-free pallet handling in high-mix, high-volume facilities.",
          },
        ],
      },
      {
        property: "software",
        value: "MiR Fleet, for coordinating several robots",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "mir-1200-pallet-jack-page",
            quote:
              "Integrate multiple autonomous pallet jacks managed through MiR Fleet, enhancing scalability and coordination.",
          },
        ],
      },
    ],
  },
  {
    format: "profile-draft-v1",
    prepared_on: "2026-12-23",
    notes: [
      "The page shows no price, shop or quote request for this robot, so its status is left as unclear. If you find the maker's sales page, add it as a source and change the status.",
      "The maker calls it a humanoid. It has two arms and a head on a wheeled base, so its body form is set to a mobile robot with an arm. Change it if you judge otherwise.",
    ],
    entity: {
      canonical_name: "Reachy 2",
      slug: "pollen-reachy-2",
      deployment_status_code: "status_unclear",
      summary:
        "Reachy 2 is an open-source robot with two arms and a head, made by Pollen Robotics for AI and robotics laboratories. It can stand on a wheeled base.",
      non_affiliation_name: "Pollen Robotics",
      categories: ["research"],
      body_form: "mobile_manipulator",
    },
    sources: [
      {
        key: "pollen-reachy-2-page",
        url: "https://pollen-robotics.com/reachy-2/",
        publisher: "Pollen Robotics",
        title: "Reachy 2: open-source humanoid robot for embodied AI",
        tier: "T2",
        fetch_mode: "full",
        what_to_copy:
          "The specification tiles (arms, payload, height, weight, ROS 2) and the passages on teleoperation and mobility.",
      },
    ],
    claims: [
      {
        property: "degrees_of_freedom",
        value: "7 per arm",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "pollen-reachy-2-page",
            quote:
              "With 7 degrees of freedom, Reachy 2's arms mirror the dimensions, proportions and movements of an adult human arm.",
          },
        ],
      },
      {
        property: "payload_kg",
        value: "About 3 kg per arm",
        unit: "kg",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "pollen-reachy-2-page",
            quote: "~3 kg Payload per arm",
          },
        ],
      },
      {
        property: "height_m",
        value: "136 to 166 cm, adjustable",
        unit: "cm",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "pollen-reachy-2-page",
            quote: "136-166 cm Adjustable height",
          },
        ],
      },
      {
        property: "mass_kg",
        value: "Up to 50 kg",
        unit: "kg",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "pollen-reachy-2-page",
            quote: "Up to 50 kg Full robot weight",
          },
        ],
      },
      {
        property: "capability",
        value:
          "Controlled from a distance with a virtual-reality headset, moving its arms, hands and head",
        evidence_class: "MD",
        confidence: "medium",
        capability_status: "claimed",
        capability_class: "manipulation",
        quotes: [
          {
            source: "pollen-reachy-2-page",
            quote: "Take control of Reachy 2 remotely using VR and our teleoperation application.",
          },
        ],
      },
      {
        property: "capability",
        value: "Controlled in Python, with open-source software",
        evidence_class: "MD",
        confidence: "medium",
        capability_status: "claimed",
        capability_class: "programmable-control",
        quotes: [
          {
            source: "pollen-reachy-2-page",
            quote: "Fully open source. Teleoperated or controlled with Python.",
          },
        ],
      },
      {
        property: "deployment",
        value: "Made for AI and robotics laboratories",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "pollen-reachy-2-page",
            quote: "The ideal bimanual mobile manipulator for AI & robotics labs.",
          },
        ],
      },
      {
        property: "software",
        value: "ROS 2 Humble, a Python development kit and a virtual-reality teleoperation app",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "pollen-reachy-2-page",
            quote: "Runs on ROS 2 Humble.",
          },
          {
            source: "pollen-reachy-2-page",
            quote: "Jump straight into our Python SDK or VR teleoperation app",
          },
        ],
      },
    ],
  },
  {
    format: "profile-draft-v1",
    prepared_on: "2026-12-23",
    notes: [
      "The page sells two versions: Wireless, with its own computer and battery, and Lite, which needs yours. It gives no size or weight. Prices are left out because they change.",
    ],
    entity: {
      canonical_name: "Reachy Mini",
      slug: "pollen-reachy-mini",
      deployment_status_code: "commercially_available",
      summary:
        "Reachy Mini is a small desktop robot with a moving head and antennas, made by Pollen Robotics. It comes as a kit to build, and people use it to talk to and to program.",
      non_affiliation_name: "Pollen Robotics",
      categories: ["research", "domestic"],
      body_form: "other",
    },
    sources: [
      {
        key: "pollen-reachy-mini-page",
        url: "https://pollen-robotics.com/reachy-mini/",
        publisher: "Pollen Robotics",
        title: "Reachy Mini: open-source AI desktop robot by Hugging Face",
        tier: "T2",
        fetch_mode: "full",
        what_to_copy:
          "The opening lines, the comparison of the Wireless and Lite versions, and the passages on apps and moves.",
      },
    ],
    claims: [
      {
        property: "capability",
        value: "Holds a spoken conversation and looks at the person as it speaks",
        evidence_class: "MD",
        confidence: "medium",
        capability_status: "claimed",
        capability_class: "autonomous-operation",
        quotes: [
          {
            source: "pollen-reachy-mini-page",
            quote:
              "Conversation is built in. Ask it anything, and it answers out loud, looking at you as it speaks.",
          },
        ],
      },
      {
        property: "capability",
        value: "Lets people make apps by describing them in a chat",
        evidence_class: "MD",
        confidence: "medium",
        capability_status: "claimed",
        capability_class: "programmable-control",
        quotes: [
          {
            source: "pollen-reachy-mini-page",
            quote:
              "Describe it in a chat. An AI agent writes the code, a preview runs it on your real robot",
          },
        ],
      },
      {
        property: "limitation",
        value:
          "The Lite version has no computer of its own: a connected computer does the processing",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "pollen-reachy-mini-page",
            quote: "plugs into your Mac, PC or Linux machine, which does the thinking.",
          },
        ],
      },
      {
        property: "limitation",
        value: "It arrives as a kit that takes about two and a half hours to build",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "pollen-reachy-mini-page",
            quote: "Ships as a DIY kit, tools included, about 2.5 hours to assemble.",
          },
        ],
      },
      {
        property: "deployment",
        value: "People who build and program robots",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "pollen-reachy-mini-page",
            quote: "Expressive, open-source robots for AI builders and makers.",
          },
        ],
      },
      {
        property: "software",
        value:
          "A catalogue of more than 600 apps; a JavaScript development kit; a Raspberry Pi CM4 computer in the Wireless version",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "pollen-reachy-mini-page",
            quote: "600 + apps, one click install",
          },
          {
            source: "pollen-reachy-mini-page",
            quote: "JS SDK on npm",
          },
          {
            source: "pollen-reachy-mini-page",
            quote: "Raspberry Pi CM4, built in",
          },
        ],
      },
    ],
  },
  {
    format: "profile-draft-v1",
    prepared_on: "2026-12-23",
    notes: [
      "The maker's page shows no price, shop or quote request. Checked 2026-12-31: the maker announced its launch in May 2025, but we have not found a page that sells it, so the status stays unclear until you add one.",
    ],
    entity: {
      canonical_name: "PUDU CC1 Pro",
      slug: "pudu-cc1-pro",
      deployment_status_code: "status_unclear",
      summary:
        "PUDU CC1 Pro is a floor-cleaning robot made by Pudu Robotics for large buildings. It sweeps, scrubs, vacuums and mops.",
      non_affiliation_name: "Pudu Robotics",
      categories: ["domestic"],
      body_form: "floor_cleaner",
    },
    sources: [
      {
        key: "pudu-cc1-pro-page",
        url: "https://www.pudurobotics.com/en/products/cc1-pro",
        publisher: "Pudu Robotics",
        title: "PUDU CC1 Pro | AI-powered 'Always-on' 4-in-1 Commercial Cleaning Robot",
        tier: "T2",
        fetch_mode: "full",
        what_to_copy:
          "The specifications (Run-time, Cleaning Capabilities, Weight, Dimensions, Cruising Speed) and the passages on navigation and docking.",
      },
    ],
    claims: [
      {
        property: "mass_kg",
        value: "75 kg",
        unit: "kg",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "pudu-cc1-pro-page",
            quote: "Weight 75 kg (165.35 lbs)",
          },
        ],
      },
      {
        property: "height_m",
        value: "695 mm",
        unit: "mm",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "pudu-cc1-pro-page",
            quote: "Dimensions 629 x 552 x 695 mm",
          },
        ],
      },
      {
        property: "top_speed_m_s",
        value: "0.2 to 1.2 m/s, adjustable",
        unit: "m/s",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "pudu-cc1-pro-page",
            quote: "Cruising Speed 0.2 m/s ~ 1.2 m/s",
          },
        ],
      },
      {
        property: "battery_life_h",
        value:
          "5 hours scrubbing or sweeping and vacuuming; 4 hours vacuuming carpet; 9 hours silent mopping",
        unit: "h",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "pudu-cc1-pro-page",
            quote: "Scrubbing: 5hSweeping & Vacuuming: 5hCarpet Vacuuming: 4hSilent Mopping: 9h",
          },
        ],
      },
      {
        property: "capability",
        value: "Finds its way with cameras and a laser scanner, without QR codes on the floor",
        evidence_class: "MD",
        confidence: "medium",
        capability_status: "claimed",
        capability_class: "autonomous-navigation",
        quotes: [
          {
            source: "pudu-cc1-pro-page",
            quote:
              "Powered by a fusion of VSLAM and LiDAR, the robot navigates complex environments with high accuracy",
          },
          {
            source: "pudu-cc1-pro-page",
            quote: "no QR codes required",
          },
        ],
      },
      {
        property: "capability",
        value: "Goes back to its dock to charge",
        evidence_class: "MD",
        confidence: "medium",
        capability_status: "claimed",
        capability_class: "autonomous-operation",
        quotes: [
          {
            source: "pudu-cc1-pro-page",
            quote:
              "Automatically returns to the docking station for charging, ensuring extended run-time.",
          },
        ],
      },
      {
        property: "deployment",
        value: "Made for large indoor spaces of 5,000 to 8,000 square metres",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "pudu-cc1-pro-page",
            quote: "it covers 5,000–8,000 m², enabling smart upgrades in large-scale spaces.",
          },
        ],
      },
      {
        property: "software",
        value: "AI vision that checks the cleaning and makes a heatmap after each task",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "pudu-cc1-pro-page",
            quote:
              "It detects leftover stains, triggers spot re-cleaning, and generates heatmaps after each task",
          },
        ],
      },
    ],
  },
  {
    format: "profile-draft-v1",
    prepared_on: "2026-12-23",
    notes: [
      "This is a remotely operated vehicle: a pilot steers it through a cable. Don't describe it as autonomous.",
      "Depth and weight depend on the tubes and ballast chosen. Keep the conditions in the wording.",
    ],
    entity: {
      canonical_name: "BlueROV2",
      slug: "blue-robotics-bluerov2",
      deployment_status_code: "commercially_available",
      summary:
        "BlueROV2 is an underwater vehicle made by Blue Robotics for inspection, research and exploration. A pilot controls it from the surface through a cable.",
      non_affiliation_name: "Blue Robotics",
      categories: ["ocean", "industrial", "research"],
      body_form: "underwater_vehicle",
    },
    sources: [
      {
        key: "blue-robotics-bluerov2-page",
        url: "https://bluerobotics.com/store/rov/bluerov2/",
        publisher: "Blue Robotics",
        title: "BlueROV2 - Affordable and Capable Underwater ROV",
        tier: "T2",
        fetch_mode: "full",
        what_to_copy:
          "The technical details table (Weight in Air, Performance, Battery) and the BlueOS passage.",
      },
    ],
    claims: [
      {
        property: "mass_kg",
        value: "11 to 12 kg in air, with the standard ballast and battery",
        unit: "kg",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "blue-robotics-bluerov2-page",
            quote:
              "Weight in Air (with default Ballast and Blue Robotics Lithium-ion Battery) 11–12 kg",
          },
        ],
      },
      {
        property: "payload_kg",
        value: "1.2 to 1.4 kg, depending on the lights fitted",
        unit: "kg",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "blue-robotics-bluerov2-page",
            quote: "1.2 kg (4x Lumens) to 1.4 kg (no Lumens)",
          },
        ],
      },
      {
        property: "top_speed_m_s",
        value: "1.5 m/s forward",
        unit: "m/s",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "blue-robotics-bluerov2-page",
            quote: "Maximum Forward Speed 1.5 m/s",
          },
        ],
      },
      {
        property: "battery_life_h",
        value: "About 2 hours in normal use; about 4 hours in light use",
        unit: "h",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "blue-robotics-bluerov2-page",
            quote: "~2 hours (normal use) ~4 hours (light use)",
          },
        ],
      },
      {
        property: "maximum_depth_m",
        value: "100 m with acrylic tubes; 300 m with aluminium tubes",
        unit: "m",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "blue-robotics-bluerov2-page",
            quote: "100 m (w/ acrylic tubes) 300 m (w/ aluminum tubes)",
          },
        ],
      },
      {
        property: "capability",
        value: "Films underwater with a high-definition camera that the pilot can tilt",
        evidence_class: "MD",
        confidence: "medium",
        capability_status: "claimed",
        capability_class: "sensing-inspection",
        quotes: [
          {
            source: "blue-robotics-bluerov2-page",
            quote: "allowing the pilot to aim it up or down independently of the ROV.",
          },
        ],
      },
      {
        property: "limitation",
        value: "It arrives partly assembled and takes 6 to 8 hours to finish",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "blue-robotics-bluerov2-page",
            quote: "The BlueROV2 comes partially assembled and requires 6–8 hours of assembly.",
          },
        ],
      },
      {
        property: "deployment",
        value: "Underwater inspection, research and exploration",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "blue-robotics-bluerov2-page",
            quote:
              "highly customizable underwater ROV designed for inspections, research, and exploration.",
          },
        ],
      },
      {
        property: "software",
        value:
          "BlueOS, open-source software on a Raspberry Pi 4, running the ArduSub vehicle control software",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "blue-robotics-bluerov2-page",
            quote: "The Navigator is coupled with a Raspberry Pi 4 computer",
          },
          {
            source: "blue-robotics-bluerov2-page",
            quote: "It runs our open-source BlueOS software",
          },
          {
            source: "blue-robotics-bluerov2-page",
            quote: "BlueOS runs the ArduSub vehicle control software",
          },
        ],
      },
    ],
  },
  {
    format: "profile-draft-v1",
    prepared_on: "2026-12-23",
    notes: [
      "It is a fixed-wing drone, not a multirotor, so the body form is Other.",
      "Obstacle avoidance is marked on the page as available in beta, so it is left out.",
      "Flight permissions vary by country. The page's statements about approvals are left out.",
    ],
    entity: {
      canonical_name: "WingtraRAY",
      slug: "wingtra-ray",
      deployment_status_code: "commercially_available",
      summary:
        "WingtraRAY is a fixed-wing drone made by Wingtra for surveying and mapping. It takes off and lands vertically.",
      non_affiliation_name: "Wingtra",
      categories: ["drones"],
      body_form: "other",
    },
    sources: [
      {
        key: "wingtra-ray-page",
        url: "https://wingtra.com/ray/",
        publisher: "Wingtra",
        title:
          "WingtraRAY | Survey and mapping drone for faster results and confidence in the field | Wingtra",
        tier: "T2",
        fetch_mode: "full",
        what_to_copy:
          "The Performance table (Maximum flight time), the technical description (Tailsitter...) and the software passage.",
      },
    ],
    claims: [
      {
        property: "battery_life_h",
        value: "Up to 59 minutes of flight with a camera; 45 minutes with a laser scanner",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "wingtra-ray-page",
            quote: "RGB and multispectral sensors 59 min",
          },
          {
            source: "wingtra-ray-page",
            quote: "LIDAR sensor 45 min",
          },
        ],
      },
      {
        property: "top_speed_m_s",
        value: "22 m/s",
        unit: "m/s",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "wingtra-ray-page",
            quote: "WingtraRAY flies at up to 22 m/s",
          },
        ],
      },
      {
        property: "flight_type",
        value: "Fixed wings, with vertical take-off and landing",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "wingtra-ray-page",
            quote:
              "Tailsitter vertical take-off and landing (VTOL) fixed-wing drone for mapping and surveying",
          },
        ],
      },
      {
        property: "capability",
        value:
          "Changes its own speed, between 16 and 22 m/s, to cover more ground while keeping the data clean",
        evidence_class: "MD",
        confidence: "medium",
        capability_status: "claimed",
        capability_class: "autonomous-operation",
        quotes: [
          {
            source: "wingtra-ray-page",
            quote:
              "WingtraRAY adjusts its speed automatically (between 16–22 m/s) to maximize coverage while keeping your data clean",
          },
        ],
      },
      {
        property: "deployment",
        value: "Surveying construction sites, mines, roads and corridors",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "wingtra-ray-page",
            quote:
              "It works best for surveyors, engineers and GIS teams mapping construction sites, mines, roads, corridors",
          },
        ],
      },
      {
        property: "software",
        value: "Wingtra software for planning, flying, geotagging and handing over the data",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "wingtra-ray-page",
            quote:
              "Wingtra software connects office work with field capture, helping teams plan, fly, geotag and hand off processing-ready aerial data",
          },
        ],
      },
    ],
  },
  {
    format: "profile-draft-v1",
    prepared_on: "2026-12-23",
    notes: [
      "Status is Operational because the page names retailers that use it across their stores. The large totals on the page (tags scanned, items found) are marketing counters and are left out.",
    ],
    entity: {
      canonical_name: "Tally",
      slug: "simbe-tally",
      deployment_status_code: "operational",
      summary:
        "Tally is a mobile robot made by Simbe that moves through shop aisles, scanning shelves for missing items, wrong prices and misplaced products.",
      non_affiliation_name: "Simbe Robotics",
      categories: ["domestic"],
      body_form: "other",
    },
    sources: [
      {
        key: "simbe-tally-page",
        url: "https://www.simberobotics.com/store-intelligence/tally",
        publisher: "Simbe Robotics",
        title: "Meet Tally: The Autonomous, Shelf-Scanning Inventory Robot",
        tier: "T2",
        fetch_mode: "full",
        what_to_copy:
          "The opening passages, the timeline, and the list of features (autonomy, operating hours).",
      },
    ],
    claims: [
      {
        property: "battery_life_h",
        value: "Up to 12 hours per charge",
        unit: "h",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "simbe-tally-page",
            quote: "Up to 12 hours of continuous operation per charge",
          },
        ],
      },
      {
        property: "capability",
        value: "Scans the shelves in every aisle by itself",
        evidence_class: "MD",
        confidence: "medium",
        capability_status: "claimed",
        capability_class: "sensing-inspection",
        quotes: [
          {
            source: "simbe-tally-page",
            quote:
              "Tally autonomously scans every aisle, capturing the data your team needs to keep shelves full and priced right.",
          },
        ],
      },
      {
        property: "capability",
        value: "Goes round the whole shop in one go",
        evidence_class: "MD",
        confidence: "medium",
        capability_status: "claimed",
        capability_class: "autonomous-navigation",
        quotes: [
          {
            source: "simbe-tally-page",
            quote: "Full traversal autonomy, allowing Tally to scan the store in one go",
          },
        ],
      },
      {
        property: "deployment",
        value:
          "Shops: Schnuck Markets uses it chain-wide, and BJ's Wholesale Club and ShopRite stores use it",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "simbe-tally-page",
            quote: "Schnuck Markets becomes the world",
          },
          {
            source: "simbe-tally-page",
            quote: "first grocer to deploy shelf intelligence robots chain-wide",
          },
          {
            source: "simbe-tally-page",
            quote:
              "Wholesale Club partners with Simbe to become the first wholesale club to use in-store intelligence, eventually scaling chain-wide.",
          },
          {
            source: "simbe-tally-page",
            quote: "expands Tally to more ShopRite stores after a successful pilot.",
          },
        ],
      },
      {
        property: "software",
        value:
          "Simbe's computer vision on NVIDIA hardware; staff get task lists in the Simbe Mobile App",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "simbe-tally-page",
            quote: "Powered by NVIDIA edge technology, Tally processes shelf data in real time",
          },
          {
            source: "simbe-tally-page",
            quote: "Associates receive prioritized task lists in the Simbe Mobile App",
          },
        ],
      },
    ],
  },
  {
    format: "profile-draft-v1",
    prepared_on: "2026-12-23",
    notes: [
      "The page also describes Giraffe and Retriever, two other robots. Don't mix their figures in.",
    ],
    entity: {
      canonical_name: "Autopicker",
      slug: "brightpick-autopicker",
      deployment_status_code: "commercially_available",
      summary:
        "Autopicker is a mobile robot with an arm, made by Brightpick. It drives through warehouse aisles and picks items into customer orders.",
      non_affiliation_name: "Brightpick",
      categories: ["industrial"],
      body_form: "mobile_manipulator",
    },
    sources: [
      {
        key: "brightpick-autopicker-page",
        url: "https://brightpick.ai/autopicker/",
        publisher: "Brightpick",
        title: "Autopicker - Brightpick",
        tier: "T2",
        fetch_mode: "full",
        what_to_copy:
          "The opening passages, the charging passage, and the sections on navigation and the Intuition software.",
      },
    ],
    claims: [
      {
        property: "battery_life_h",
        value: "Up to 12 hours; an hour of charging gives 6 hours of work",
        unit: "h",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "brightpick-autopicker-page",
            quote:
              "Each robot has up to 12 hours of battery life and requires 1 hour of charge for 6 hours of work.",
          },
        ],
      },
      {
        property: "capability",
        value: "Picks items and puts orders together in the aisles",
        evidence_class: "MD",
        confidence: "medium",
        capability_status: "claimed",
        capability_class: "manipulation",
        quotes: [
          {
            source: "brightpick-autopicker-page",
            quote:
              "Brightpick Autopickers robotically pick and consolidate orders directly in the warehouse aisles.",
          },
        ],
      },
      {
        property: "capability",
        value: "Finds its way without QR codes or markers on the floor",
        evidence_class: "MD",
        confidence: "medium",
        capability_status: "claimed",
        capability_class: "autonomous-navigation",
        quotes: [
          {
            source: "brightpick-autopicker-page",
            quote:
              "The robots use SLAM and AI-based navigation, without the need for QR codes, markers, or fixed guidance infrastructure on the floor.",
          },
        ],
      },
      {
        property: "limitation",
        value: "People still pick heavy or complex items, at a station the robot brings them to",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "brightpick-autopicker-page",
            quote:
              "Robots bring products to a picking station, where an operator completes the pick Used for complex / heavy items, batch picks, and as a fallback to robotic picking",
          },
        ],
      },
      {
        property: "deployment",
        value: "Warehouses, by monthly subscription or purchase",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "brightpick-autopicker-page",
            quote: "Monthly subscription payment for robots and software",
          },
          {
            source: "brightpick-autopicker-page",
            quote: "You own all hardware and software",
          },
        ],
      },
      {
        property: "software",
        value:
          "Intuition, which links the robots to the warehouse management system through standard interfaces",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "brightpick-autopicker-page",
            quote:
              "Our Intuition software acts as a smart control layer between your WMS and the fulfillment process.",
          },
        ],
      },
    ],
  },
  {
    format: "profile-draft-v1",
    prepared_on: "2026-12-23",
    notes: [
      "Status is Pilot: the page describes a first customer pilot with Hyundai and a small number of early adopters. This is the electric Atlas, not the earlier hydraulic research robot.",
    ],
    entity: {
      canonical_name: "Atlas",
      slug: "boston-dynamics-atlas",
      deployment_status_code: "pilot",
      summary:
        "Atlas is an electric humanoid robot made by Boston Dynamics for moving materials in factories. It is being tried with a small number of early customers.",
      non_affiliation_name: "Boston Dynamics",
      categories: ["humanoid", "industrial"],
      body_form: "humanoid",
    },
    sources: [
      {
        key: "boston-dynamics-atlas-page",
        url: "https://bostondynamics.com/products/atlas/",
        publisher: "Boston Dynamics",
        title: "Atlas Humanoid Robot | Boston Dynamics",
        tier: "T2",
        fetch_mode: "full",
        what_to_copy:
          "The specifications (Battery Life, Weight Capacity, DoF, Reach, Height, Weight) and the Commercial Vision section.",
      },
    ],
    claims: [
      {
        property: "height_m",
        value: "1.9 m",
        unit: "m",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "boston-dynamics-atlas-page",
            quote: "Height 1.9 m (6.2 ft)",
          },
        ],
      },
      {
        property: "mass_kg",
        value: "90 kg",
        unit: "kg",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "boston-dynamics-atlas-page",
            quote: "Weight 90 kg (198 lbs)",
          },
        ],
      },
      {
        property: "payload_kg",
        value: "50 kg briefly; 30 kg sustained",
        unit: "kg",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "boston-dynamics-atlas-page",
            quote: "Weight Capacity (Instant) 50 kg (110 lbs)",
          },
          {
            source: "boston-dynamics-atlas-page",
            quote: "Weight Capacity (Sustained) 30 kg (66 lbs)",
          },
        ],
      },
      {
        property: "degrees_of_freedom",
        value: "56",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "boston-dynamics-atlas-page",
            quote: "DoF 56",
          },
        ],
      },
      {
        property: "battery_life_h",
        value: "4 hours; it swaps its own battery",
        unit: "h",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "boston-dynamics-atlas-page",
            quote: "Battery Life 4 hours",
          },
          {
            source: "boston-dynamics-atlas-page",
            quote: "self-swappable batteries for continuous operation.",
          },
        ],
      },
      {
        property: "capability",
        value: "Goes to a charging station and changes its own battery",
        evidence_class: "MD",
        confidence: "medium",
        capability_status: "claimed",
        capability_class: "autonomous-operation",
        quotes: [
          {
            source: "boston-dynamics-atlas-page",
            quote:
              "Atlas autonomously navigates to a charging station and swaps out its own battery before getting right back on task.",
          },
        ],
      },
      {
        property: "capability",
        value: "Moves materials with little supervision",
        evidence_class: "MD",
        confidence: "medium",
        capability_status: "claimed",
        capability_class: "load-handling",
        quotes: [
          {
            source: "boston-dynamics-atlas-page",
            quote:
              "Atlas requires minimal supervision for a range of material handling applications",
          },
        ],
      },
      {
        property: "deployment",
        value:
          "Field testing with Hyundai on sequencing tasks; a small number of early adopters to follow",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "boston-dynamics-atlas-page",
            quote:
              "Atlas is already taking its first steps into a customer facility with Hyundai for field testing on real-world sequencing tasks.",
          },
          {
            source: "boston-dynamics-atlas-page",
            quote: "We will be starting with a select number of early adopters",
          },
        ],
      },
      {
        property: "software",
        value:
          "Orbit, which connects Atlas to factory and warehouse systems and shows how the fleet is doing",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "boston-dynamics-atlas-page",
            quote: "your tool to connect Atlas to MES, WMS, and other systems of record",
          },
        ],
      },
    ],
  },
  {
    format: "profile-draft-v1",
    prepared_on: "2026-12-31",
    notes: [
      "NASA is the maker here, so its own pages count as manufacturer documentation, not independent evidence.",
    ],
    entity: {
      canonical_name: "Perseverance",
      slug: "nasa-perseverance",
      deployment_status_code: "operational",
      summary: "Perseverance is a six-wheeled rover built by NASA's Jet Propulsion Laboratory. It studies rocks on Mars and collects samples, commanded by a team on Earth.",
      non_affiliation_name: "NASA",
      categories: ["space", "research"],
      body_form: "planetary_rover",
    },
    sources: [
      {
        key: "rover-components",
        url: "https://science.nasa.gov/mission/mars-2020-perseverance/rover-components/",
        publisher: "NASA",
        tier: "T2",
        fetch_mode: "full",
        what_to_copy: "The Body, Brains, Wheels and Navigation Cameras sections, each with its Tech Specs.",
      },
    ],
    claims: [
      {
        property: "mass_kg",
        value: "1,025 kg",
        unit: "kg",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          { source: "rover-components", quote: "2,260 pounds / 1,025 kilograms" },
        ],
      },
      {
        property: "height_m",
        value: "2.2 m",
        unit: "m",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          { source: "rover-components", quote: "Height 7 feet (2.2 meters)" },
        ],
      },
      {
        property: "top_speed_m_s",
        value: "Just under 0.1 mph on flat, hard ground (152 metres per hour)",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          { source: "rover-components", quote: "Its top speed on flat, hard ground is just under 0.1 mph (152 meters per hour)" },
        ],
      },
      {
        property: "capability",
        value: "Drives over knee-high rocks, up to 40 cm",
        evidence_class: "MD",
        confidence: "medium",
        capability_status: "claimed",
        capability_class: "autonomous-navigation",
        quotes: [
          { source: "rover-components", quote: "Enable the rover to drive over knee-high rocks up to 15.75 inches (40 centimeters)" },
        ],
      },
      {
        property: "autonomy",
        value: "The team on Earth commands it to drive, take pictures and use its instruments; it also navigates by itself for part of its driving",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          { source: "rover-components", quote: "The flight team on Earth commands the rover to take pictures, drive, and operate the instruments." },
          { source: "rover-components", quote: "particularly when the rover navigates autonomously" },
        ],
      },
      {
        property: "deployment",
        value: "The surface of Mars",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          { source: "rover-components", quote: "soon after the rover landed, to expose it to the Martian atmosphere" },
        ],
      },
      {
        property: "software",
        value: "Two identical onboard computers, one of them a spare, with a radiation-hardened PowerPC 750 processor. The page does not name the flight software",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          { source: "rover-components", quote: "has two identical RCEs so there is always a spare" },
          { source: "rover-components", quote: "Radiation-hardened central processor with PowerPC 750 Architecture" },
        ],
      },
    ],
  },
  {
    format: "profile-draft-v1",
    prepared_on: "2026-12-31",
    notes: [
      "The helicopter has flown for the last time, so its status is “Research concluded”. Keep the past tense in the summary.",
      "Its two rotors sit one above the other. The illustrative drone on the profile has four, so it explains rotor aircraft in general, not this one.",
    ],
    entity: {
      canonical_name: "Ingenuity",
      slug: "nasa-ingenuity",
      deployment_status_code: "research_concluded",
      summary: "Ingenuity was a small helicopter built by NASA's Jet Propulsion Laboratory. It travelled to Mars with the Perseverance rover and made the first powered flight on another planet.",
      non_affiliation_name: "NASA",
      categories: ["space", "drones", "research"],
      body_form: "multirotor",
    },
    sources: [
      {
        key: "mission-page",
        url: "https://science.nasa.gov/mission/mars-2020-perseverance/ingenuity-mars-helicopter/",
        publisher: "NASA",
        tier: "T2",
        fetch_mode: "full",
        what_to_copy: "The introduction, Key Facts, and the table with Mass, Weight and Width.",
      },
      {
        key: "f-prime-article",
        url: "https://www.nasa.gov/solar-system/meet-the-open-source-software-powering-nasas-ingenuity-mars-helicopter/",
        publisher: "NASA",
        tier: "T2",
        fetch_mode: "full",
        what_to_copy: "The first paragraphs, about the F Prime flight software.",
      },
    ],
    claims: [
      {
        property: "mass_kg",
        value: "1.8 kg",
        unit: "kg",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          { source: "mission-page", quote: "Mass 3.97 pounds (1.8 kilograms)" },
        ],
      },
      {
        property: "capability",
        value: "Completed 72 flights in almost three years, after being designed for at most five",
        evidence_class: "MD",
        confidence: "medium",
        capability_status: "claimed",
        capability_class: "autonomous-operation",
        quotes: [
          { source: "mission-page", quote: "the helicopter eventually completed 72 flights across nearly three years" },
          { source: "mission-page", quote: "would make no more than five test flights in 30 days" },
        ],
      },
      {
        property: "capability",
        value: "Flew as high as 24 m and covered 17 km in total",
        evidence_class: "MD",
        confidence: "medium",
        capability_status: "claimed",
        capability_class: "autonomous-navigation",
        quotes: [
          { source: "mission-page", quote: "covering 10.5 miles (17.0 kilometers), and reaching altitudes as high as 78.7 feet (24.0 meters)" },
        ],
      },
      {
        property: "deployment",
        value: "Mars; it no longer flies",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          { source: "mission-page", quote: "the first powered flight on another planet" },
          { source: "mission-page", quote: "Ingenuity flew for the last time on" },
        ],
      },
      {
        property: "software",
        value: "F Prime, open-source flight software created at NASA's Jet Propulsion Laboratory",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          { source: "f-prime-article", quote: "the open-source flight software called F Prime" },
        ],
      },
    ],
  },
  {
    format: "profile-draft-v1",
    prepared_on: "2026-12-31",
    entity: {
      canonical_name: "Astrobee",
      slug: "nasa-astrobee",
      deployment_status_code: "operational",
      summary: "Astrobee is a set of three cube-shaped robots made by NASA that fly inside the International Space Station, helping with routine tasks and carrying experiments.",
      non_affiliation_name: "NASA",
      categories: ["space", "research"],
      body_form: "free_flyer",
    },
    sources: [
      {
        key: "astrobee-page",
        url: "https://www.nasa.gov/ames/astrobee/",
        publisher: "NASA",
        tier: "T2",
        fetch_mode: "full",
        what_to_copy: "The introduction, Milestones and Fast Facts.",
      },
      {
        key: "astrobee-software",
        url: "https://github.com/nasa/astrobee",
        publisher: "NASA",
        tier: "T2",
        fetch_mode: "full",
        what_to_copy: "The About section of the README.",
      },
    ],
    claims: [
      {
        property: "capability",
        value: "Takes inventory, films experiments and works with the other robots to move cargo",
        evidence_class: "MD",
        confidence: "medium",
        capability_status: "claimed",
        capability_class: "sensing-inspection",
        quotes: [
          { source: "astrobee-page", quote: "the robots are designed to complete tasks such as taking inventory, documenting experiments" },
          { source: "astrobee-page", quote: "or working together to move cargo throughout the station" },
        ],
      },
      {
        property: "capability",
        value: "Holds on to handrails with a small arm, to save energy or to help astronauts",
        evidence_class: "MD",
        confidence: "medium",
        capability_status: "claimed",
        capability_class: "manipulation",
        quotes: [
          { source: "astrobee-page", quote: "allows it to grasp station handrails in order to conserve energy or to assist astronauts" },
        ],
      },
      {
        property: "autonomy",
        value: "Works by itself, or by remote control from astronauts, flight controllers or researchers on the ground",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          { source: "astrobee-page", quote: "Working autonomously or via remote control by astronauts, flight controllers or researchers on the ground" },
        ],
      },
      {
        property: "width_m",
        value: "32 cm (12.5 in)",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          { source: "astrobee-page", quote: "The robots are shaped like cubes 12.5 inches wide." },
        ],
      },
      {
        property: "deployment",
        value: "Inside the International Space Station, since 2019",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          { source: "astrobee-software", quote: "robots have been operating inside the International Space Station (ISS) since 2019" },
        ],
      },
      {
        property: "software",
        value: "Open-source Astrobee Robot Software, mostly in C++, built on the Robot Operating System (ROS), with a simulator that uses Gazebo",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          { source: "astrobee-software", quote: "uses the open-source Robot Operating System (ROS) framework as message-passing middleware" },
          { source: "astrobee-software", quote: "primarily written in C++" },
        ],
      },
    ],
  },
  {
    format: "profile-draft-v1",
    prepared_on: "2026-12-31",
    notes: [
      "The page also lists intelligence, surveillance and reconnaissance among possible uses. We don't enter it as a use; raise it with a senior editor if you think the category should change.",
    ],
    entity: {
      canonical_name: "Hydrus",
      slug: "advanced-navigation-hydrus",
      deployment_status_code: "commercially_available",
      summary: "Hydrus is a small underwater vehicle made by Advanced Navigation. It surveys and films the seabed, reefs and underwater structures without a cable to the surface.",
      non_affiliation_name: "Advanced Navigation",
      categories: ["ocean", "industrial", "research"],
      body_form: "underwater_vehicle",
    },
    sources: [
      {
        key: "hydrus-page",
        url: "https://www.advancednavigation.com/robotics/micro-auv/hydrus/",
        publisher: "Advanced Navigation",
        tier: "T2",
        fetch_mode: "full",
        what_to_copy: "Key Numbers, Open Platform, and the Specifications table.",
      },
    ],
    claims: [
      {
        property: "mass_kg",
        value: "7.1 kg",
        unit: "kg",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          { source: "hydrus-page", quote: "Weight 7.1 kg" },
        ],
      },
      {
        property: "maximum_depth_m",
        value: "300 m",
        unit: "m",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          { source: "hydrus-page", quote: "Depth Rating 300 m" },
        ],
      },
      {
        property: "top_speed_m_s",
        value: "1.5 knots (about 0.8 m/s)",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          { source: "hydrus-page", quote: "Transit Speed 1.5 knots" },
        ],
      },
      {
        property: "battery_life_h",
        value: "2 hours",
        unit: "h",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          { source: "hydrus-page", quote: "2hrs Endurance" },
        ],
      },
      {
        property: "capability",
        value: "Films in 4K and places the footage on a map",
        evidence_class: "MD",
        confidence: "medium",
        capability_status: "claimed",
        capability_class: "sensing-inspection",
        quotes: [
          { source: "hydrus-page", quote: "delivers high quality georeferenced footage" },
        ],
      },
      {
        property: "autonomy",
        value: "Carries out planned missions by itself, without a cable",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          { source: "hydrus-page", quote: "Hydrus can be operated untethered, autonomously without the need for large vessels or expert crews." },
        ],
      },
      {
        property: "deployment",
        value: "Offered for reef and habitat monitoring, site investigation, and inspection of cables and pipelines",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          { source: "hydrus-page", quote: "Inspection of subsea cables" },
        ],
      },
      {
        property: "software",
        value: "Mission planning software for saving and repeating missions; an open platform that runs custom software on board",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          { source: "hydrus-page", quote: "Using the mission planning software, Hydrus missions can be saved and repeated as often as needed" },
          { source: "hydrus-page", quote: "allowing users to run custom software directly onboard" },
        ],
      },
    ],
  },
  {
    format: "profile-draft-v1",
    prepared_on: "2026-12-31",
    notes: [
      "Woods Hole Oceanographic Institution both developed and runs this vehicle, so its page counts as manufacturer documentation.",
    ],
    entity: {
      canonical_name: "Sentry",
      slug: "whoi-sentry",
      deployment_status_code: "operational",
      summary: "Sentry is an underwater vehicle operated by Woods Hole Oceanographic Institution. It maps and photographs the deep seafloor for scientists, without a cable or a crew on board.",
      non_affiliation_name: "Woods Hole Oceanographic Institution",
      categories: ["ocean", "research"],
      body_form: "underwater_vehicle",
    },
    sources: [
      {
        key: "sentry-page",
        url: "https://www.whoi.edu/what-we-do/explore/underwater-vehicles/auvs/sentry/",
        publisher: "Woods Hole Oceanographic Institution",
        tier: "T2",
        fetch_mode: "full",
        what_to_copy: "The introduction, down to the paragraph on the navigation system.",
      },
    ],
    claims: [
      {
        property: "maximum_depth_m",
        value: "6,000 m",
        unit: "m",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          { source: "sentry-page", quote: "capable of exploring the ocean down to 6,000 meters" },
        ],
      },
      {
        property: "capability",
        value: "Maps the seafloor with sonar and magnetic sensors, and takes photographs of it",
        evidence_class: "MD",
        confidence: "medium",
        capability_status: "claimed",
        capability_class: "sensing-inspection",
        quotes: [
          { source: "sentry-page", quote: "Sentry produces bathymetric, sidescan, subbottom, and magnetic maps of the seafloor" },
        ],
      },
      {
        property: "autonomy",
        value: "Works by itself; people on the ship can check on it and give it a new task while it is on the bottom",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          { source: "sentry-page", quote: "is a fully autonomous underwater vehicle" },
          { source: "sentry-page", quote: "to retask the vehicle while on the bottom" },
        ],
      },
      {
        property: "deployment",
        value: "Deep-sea research, as part of the National Deep Submergence Facility",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          { source: "sentry-page", quote: "is part of the National Deep Submergence Facility" },
        ],
      },
      {
        property: "software",
        value: "A navigation system that combines a Doppler velocity log, inertial navigation and acoustic positioning. The page does not name its software",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          { source: "sentry-page", quote: "navigation system uses a doppler velocity log and inertial navigation system" },
        ],
      },
    ],
  },
  {
    format: "profile-draft-v1",
    prepared_on: "2026-12-31",
    notes: [
      "The page gives no date for its latest expedition. If you find it has been retired, change the status before submitting.",
    ],
    entity: {
      canonical_name: "Mesobot",
      slug: "whoi-mesobot",
      deployment_status_code: "operational",
      summary: "Mesobot is an underwater robot designed by Woods Hole Oceanographic Institution to follow and film animals in the dim middle depths of the ocean.",
      non_affiliation_name: "Woods Hole Oceanographic Institution",
      categories: ["ocean", "research"],
      body_form: "underwater_vehicle",
    },
    sources: [
      {
        key: "mesobot-page",
        url: "https://www.whoi.edu/what-we-do/explore/underwater-vehicles/hybrid-vehicles/mesobot/",
        publisher: "Woods Hole Oceanographic Institution",
        tier: "T2",
        fetch_mode: "full",
        what_to_copy: "The introduction and the table of specifications.",
      },
    ],
    claims: [
      {
        property: "mass_kg",
        value: "250 kg",
        unit: "kg",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          { source: "mesobot-page", quote: "weight 250kg" },
        ],
      },
      {
        property: "height_m",
        value: "1.5 m",
        unit: "m",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          { source: "mesobot-page", quote: "1.5m high" },
        ],
      },
      {
        property: "maximum_depth_m",
        value: "1,000 m",
        unit: "m",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          { source: "mesobot-page", quote: "Maximum depth 1000m" },
        ],
      },
      {
        property: "battery_life_h",
        value: "More than 24 hours",
        unit: "h",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          { source: "mesobot-page", quote: "greater than 24 hours using lithium-ion batteries" },
        ],
      },
      {
        property: "payload_kg",
        value: "Up to 20 kg of extra samplers and sensors",
        unit: "kg",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          { source: "mesobot-page", quote: "up to 20kg for added samplers and sensors" },
        ],
      },
      {
        property: "capability",
        value: "Follows slow-moving animals automatically",
        evidence_class: "MD",
        confidence: "medium",
        capability_status: "claimed",
        capability_class: "autonomous-operation",
        quotes: [
          { source: "mesobot-page", quote: "Mesobot can follow slow-moving animals automatically" },
        ],
      },
      {
        property: "autonomy",
        value: "People can pilot it through a light cable, or it can run by itself without one",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          { source: "mesobot-page", quote: "it can be controlled either by human pilots through a lightweight tether or it can run autonomously with no tether" },
        ],
      },
      {
        property: "deployment",
        value: "Research in the ocean twilight zone",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          { source: "mesobot-page", quote: "specifically to study life in the ocean twilight zone" },
        ],
      },
      {
        property: "software",
        value: "Tracking that uses its cameras and lights to follow single animals. The page does not name its software",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          { source: "mesobot-page", quote: "using its cameras and lights to slowly follow individual animals" },
        ],
      },
    ],
  },
  {
    format: "profile-draft-v1",
    prepared_on: "2026-12-31",
    notes: [
      "This is not an approved medical device. Never describe it as a treatment or a test people can ask for, and keep the limitation claim on the profile.",
    ],
    entity: {
      canonical_name: "PillBot",
      slug: "endiatx-pillbot",
      deployment_status_code: "prototype",
      summary: "PillBot is a robotic capsule being developed by Endiatx. A patient would swallow it, and a doctor would steer it inside the stomach while watching live video.",
      non_affiliation_name: "Endiatx",
      categories: ["microrobots", "healthcare"],
      body_form: "capsule",
    },
    sources: [
      {
        key: "endiatx-home",
        url: "https://endiatx.com/",
        publisher: "Endiatx",
        tier: "T2",
        fetch_mode: "full",
        what_to_copy: "The PillBot section and the notice that the devices are investigational.",
      },
      {
        key: "endiatx-technology",
        url: "https://endiatx.com/technology/",
        publisher: "Endiatx",
        tier: "T2",
        fetch_mode: "full",
        what_to_copy: "The introduction, and the passage about software and spatial information.",
      },
    ],
    claims: [
      {
        property: "capability",
        value: "Designed to show live video from inside the stomach while a doctor steers it",
        evidence_class: "MD",
        confidence: "medium",
        capability_status: "claimed",
        capability_class: "sensing-inspection",
        quotes: [
          { source: "endiatx-home", quote: "combining physician-controlled navigation and real-time video in a device small enough to swallow" },
        ],
      },
      {
        property: "autonomy",
        value: "Steered by a doctor",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          { source: "endiatx-home", quote: "Navigable: Physician-controlled movement" },
        ],
      },
      {
        property: "limitation",
        value: "Investigational: no regulator has cleared or approved it, and it is not available for sale or clinical use",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          { source: "endiatx-home", quote: "are not available for commercial sale or clinical use" },
        ],
      },
      {
        property: "deployment",
        value: "In development; not used in care",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          { source: "endiatx-home", quote: "PillBot is an investigational swallowable robotic capsule" },
        ],
      },
      {
        property: "software",
        value: "The maker says it is developing software that brings video and position together",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          { source: "endiatx-technology", quote: "developing software to bring visual and spatial information together" },
        ],
      },
    ],
  },
  {
    format: "profile-draft-v1",
    prepared_on: "2026-12-31",
    notes: [
      "This is a research result, not a product. The article is from November 2025: look for newer news from the same laboratory before submitting.",
    ],
    entity: {
      canonical_name: "Magnetic microrobot (ETH Zurich)",
      slug: "eth-zurich-magnetic-microrobot",
      deployment_status_code: "research",
      summary: "A tiny dissolving capsule developed by researchers at ETH Zurich. Magnets outside the body guide it through blood vessels to deliver a medicine where it is needed.",
      non_affiliation_name: "ETH Zurich",
      categories: ["microrobots", "healthcare", "research"],
      body_form: "capsule",
    },
    sources: [
      {
        key: "eth-news",
        url: "https://ethz.ch/en/news-and-events/eth-news/news/2025/11/microrobots-finding-their-way.html",
        publisher: "ETH Zurich",
        tier: "T2",
        fetch_mode: "full",
        what_to_copy: "The introduction and the sections on the capsule, the navigation system and the trials.",
      },
    ],
    claims: [
      {
        property: "capability",
        value: "Carries a medicine and releases it when a magnetic field dissolves the capsule",
        evidence_class: "MD",
        confidence: "medium",
        capability_status: "claimed",
        capability_class: "load-handling",
        quotes: [
          { source: "eth-news", quote: "released by a high-frequency magnetic field that heats the magnetic nanoparticles, dissolving the gel shell" },
        ],
      },
      {
        property: "moving_speed_m_s",
        value: "4 mm per second when rolling along a vessel wall",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          { source: "eth-news", quote: "at a speed of 4 millimetres per second" },
        ],
      },
      {
        property: "autonomy",
        value: "Steered from outside the body with magnetic fields; it does not steer itself",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          { source: "eth-news", quote: "control with magnets and guide through the body to its destination" },
        ],
      },
      {
        property: "limitation",
        value: "Tested in models and in animals. Human trials had not begun when the article was published",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          { source: "eth-news", quote: "The next goal is to begin human clinical trials as quickly as possible." },
        ],
      },
      {
        property: "deployment",
        value: "Laboratory research",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          { source: "eth-news", quote: "they were able to demonstrate in pigs that all three navigation methods work" },
        ],
      },
      {
        property: "software",
        value: "The capsule has no computer described: an electromagnetic navigation system outside the body steers it. The article does not name its software",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          { source: "eth-news", quote: "developed a modular electromagnetic navigation system suitable for use in the operating theatre" },
        ],
      },
    ],
  },
  {
    format: "profile-draft-v1",
    prepared_on: "2026-12-31",
    notes: [
      "What it may be used for differs between countries. Don't list conditions it treats, and don't repeat the page's outcome figures without the studies behind them.",
    ],
    entity: {
      canonical_name: "Symani Surgical System",
      slug: "mmi-symani",
      deployment_status_code: "commercially_available",
      summary: "Symani is a surgical robot made by Medical Microinstruments (MMI). A surgeon controls its tiny instruments to join very small vessels.",
      non_affiliation_name: "Medical Microinstruments (MMI)",
      categories: ["microrobots", "healthcare"],
      body_form: "robot_arm",
    },
    sources: [
      {
        key: "symani-page",
        url: "https://www.mmimicro.com/symani/",
        publisher: "Medical Microinstruments, Inc.",
        tier: "T2",
        fetch_mode: "full",
        what_to_copy: "The introduction and the regulatory note at the foot of the page.",
      },
      {
        key: "symani-how",
        url: "https://www.mmimicro.com/symani/how-it-works/",
        publisher: "Medical Microinstruments, Inc.",
        tier: "T2",
        fetch_mode: "full",
        what_to_copy: "The Key Features section: tremor reduction and motion scaling.",
      },
    ],
    claims: [
      {
        property: "capability",
        value: "Scales a surgeon's hand movements down to very small instruments",
        evidence_class: "MD",
        confidence: "medium",
        capability_status: "claimed",
        capability_class: "manipulation",
        quotes: [
          { source: "symani-how", quote: "Motion scaling translates natural, macro surgeon movements to NanoWrist micro instruments" },
        ],
      },
      {
        property: "capability",
        value: "Reduces the effect of hand tremor",
        evidence_class: "MD",
        confidence: "medium",
        capability_status: "claimed",
        capability_class: "manipulation",
        quotes: [
          { source: "symani-how", quote: "Tremor reduction enables precise movements" },
        ],
      },
      {
        property: "autonomy",
        value: "Controlled by a surgeon",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          { source: "symani-how", quote: "translates natural, macro surgeon movements" },
        ],
      },
      {
        property: "deployment",
        value: "Microsurgery, in places where it is authorised, including the United States",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          { source: "symani-page", quote: "authorized for use in the U.S. by the FDA and is a CE marked medical device" },
          { source: "symani-page", quote: "Clinical indications vary by geography." },
        ],
      },
      {
        property: "software",
        value: "Motion scaling and tremor reduction between the surgeon's hands and the instruments. The page does not name the software",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          { source: "symani-how", quote: "tremor-reducing and motion-scaling technologies" },
        ],
      },
    ],
  },
  {
    format: "profile-draft-v1",
    prepared_on: "2026-12-31",
    notes: [
      "The service page still says close to 1,000,000 rides; the newer announcement says more than 1 million. We use the newer one.",
      "The page states a safety record. That is the maker's own statement, so it is left out.",
    ],
    entity: {
      canonical_name: "WHILL Autonomous Service",
      slug: "whill-autonomous-service",
      deployment_status_code: "operational",
      summary: "A self-driving chair and service from WHILL. It carries one person at a time through airports and other large buildings, then returns to its base by itself.",
      non_affiliation_name: "WHILL",
      categories: ["mobility", "healthcare"],
      body_form: "personal_transporter",
    },
    sources: [
      {
        key: "service-page",
        url: "https://whill.inc/us/autonomous-service/",
        publisher: "WHILL",
        tier: "T2",
        fetch_mode: "full",
        what_to_copy: "The introduction, the device features, and the fleet management section.",
      },
      {
        key: "heathrow-news",
        url: "https://whill.inc/us/whill-autonomous-service-wins-two-heathrow-supplier-awards-2026/",
        publisher: "WHILL",
        tier: "T2",
        fetch_mode: "full",
        what_to_copy: "The paragraphs on how the service works and where it runs.",
      },
    ],
    claims: [
      {
        property: "top_speed_m_s",
        value: "Up to 2.2 mph (about 1 m/s)",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          { source: "service-page", quote: "Max speed: up to 2.2 mph" },
        ],
      },
      {
        property: "capability",
        value: "Brakes by itself when its sensors detect an obstacle",
        evidence_class: "MD",
        confidence: "medium",
        capability_status: "claimed",
        capability_class: "autonomous-navigation",
        quotes: [
          { source: "service-page", quote: "device auto-brakes when an obstacle is detected" },
        ],
      },
      {
        property: "capability",
        value: "Returns to its base by itself after each trip",
        evidence_class: "MD",
        confidence: "medium",
        capability_status: "claimed",
        capability_class: "autonomous-operation",
        quotes: [
          { source: "heathrow-news", quote: "the device returns to its base on its own after each trip" },
        ],
      },
      {
        property: "autonomy",
        value: "The passenger chooses a destination on a screen and the device drives there; staff follow the fleet remotely",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          { source: "heathrow-news", quote: "Passengers choose a destination on a touchscreen" },
          { source: "service-page", quote: "our proprietary system for remotely monitoring device performance" },
        ],
      },
      {
        property: "deployment",
        value: "Airports and hospitals, including London Heathrow; more than 1 million rides",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          { source: "heathrow-news", quote: "has completed more than 1 million autonomous rides" },
          { source: "heathrow-news", quote: "launched at Heathrow Terminal 3 in spring 2026" },
        ],
      },
      {
        property: "software",
        value: "A remote monitoring system for the fleet, linked to the software airports use to assign assistance requests",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          { source: "service-page", quote: "WHILL is fully integrated with AvTech PRM management software" },
        ],
      },
    ],
  },
  {
    format: "profile-draft-v1",
    prepared_on: "2026-12-31",
    entity: {
      canonical_name: "H2",
      slug: "unitree-h2",
      deployment_status_code: "commercially_available",
      summary: "H2 is a full-size humanoid robot made by Unitree Robotics.",
      non_affiliation_name: "Unitree Robotics",
      categories: ["humanoid", "research"],
      body_form: "humanoid",
    },
    sources: [
      {
        key: "h2-page",
        url: "https://www.unitree.com/H2/",
        publisher: "Unitree Robotics",
        tier: "T2",
        fetch_mode: "full",
        what_to_copy: "The parameter table, with price, dimensions, joints, payload and battery life.",
      },
    ],
    claims: [
      {
        property: "mass_kg",
        value: "About 70 kg with battery",
        unit: "kg",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          { source: "h2-page", quote: "Weight (With Battery) Approx. 70kg" },
        ],
      },
      {
        property: "height_m",
        value: "1.82 m",
        unit: "m",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          { source: "h2-page", quote: "1820 x 456 x 218mm" },
        ],
      },
      {
        property: "degrees_of_freedom",
        value: "31",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          { source: "h2-page", quote: "31 degrees of freedom" },
        ],
      },
      {
        property: "payload_kg",
        value: "About 7 kg per arm; about 15 kg at peak",
        unit: "kg",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          { source: "h2-page", quote: "Peak: ~15 kg; Rated: ~7 kg" },
        ],
      },
      {
        property: "battery_life_h",
        value: "About 3 hours",
        unit: "h",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          { source: "h2-page", quote: "Battery Life Approx. 3h" },
        ],
      },
      {
        property: "deployment",
        value: "Sold by the maker, from $29,900 before tax and shipping",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          { source: "h2-page", quote: "H2 $29,900" },
        ],
      },
      {
        property: "limitation",
        value: "The maker asks people to keep a safe distance and advises individual buyers to understand the limits of humanoid robots first",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          { source: "h2-page", quote: "Individual users are strongly advised to thoroughly understand the limitations of humanoid robots before making a purchase." },
        ],
      },
      {
        property: "capability",
        value: "Can be programmed by its owner in the EDU version",
        evidence_class: "MD",
        confidence: "medium",
        capability_status: "claimed",
        capability_class: "programmable-control",
        quotes: [
          { source: "h2-page", quote: "Secondary Development / YES" },
        ],
      },
      {
        property: "software",
        value: "Motion control updated over the internet; a developer interface on the EDU version",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          { source: "h2-page", quote: "Algorithms evolve continuously via OTA." },
        ],
      },
    ],
  },
  {
    format: "profile-draft-v1",
    prepared_on: "2026-12-31",
    entity: {
      canonical_name: "A2",
      slug: "unitree-a2",
      deployment_status_code: "commercially_available",
      summary: "A2 is a four-legged robot made by Unitree Robotics for industrial work such as inspection.",
      non_affiliation_name: "Unitree Robotics",
      categories: ["industrial"],
      body_form: "quadruped",
    },
    sources: [
      {
        key: "a2-page",
        url: "https://www.unitree.com/A2/",
        publisher: "Unitree Robotics",
        tier: "T2",
        fetch_mode: "full",
        what_to_copy: "The introduction and the parameter table.",
      },
    ],
    claims: [
      {
        property: "mass_kg",
        value: "About 42 kg with battery",
        unit: "kg",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          { source: "a2-page", quote: "Weighs around 42kg" },
        ],
      },
      {
        property: "payload_kg",
        value: "About 25 kg while walking; about 100 kg standing still",
        unit: "kg",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          { source: "a2-page", quote: "Continuous Walking Load Approx. 25kg" },
          { source: "a2-page", quote: "Max Standing Load Approx. 100kg" },
        ],
      },
      {
        property: "battery_life_h",
        value: "More than 5 hours without a load; more than 3 hours with 25 kg",
        unit: "h",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          { source: "a2-page", quote: ">5 hours continuous walking" },
          { source: "a2-page", quote: ">3 hours continuous walking" },
        ],
      },
      {
        property: "capability",
        value: "Climbs steps up to 30 cm high",
        evidence_class: "MD",
        confidence: "medium",
        capability_status: "claimed",
        capability_class: "legged-locomotion",
        quotes: [
          { source: "a2-page", quote: "Max Step Height: 30cm" },
        ],
      },
      {
        property: "capability",
        value: "Senses its surroundings with lidar and a camera",
        evidence_class: "MD",
        confidence: "medium",
        capability_status: "claimed",
        capability_class: "sensing-inspection",
        quotes: [
          { source: "a2-page", quote: "HD camera + front light to detect the environment ahead" },
        ],
      },
      {
        property: "deployment",
        value: "Sold through the maker's sales team",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          { source: "a2-page", quote: "please contact sales before purchasing" },
        ],
      },
      {
        property: "limitation",
        value: "The maker says users must keep a safe distance at all times",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          { source: "a2-page", quote: "Users must keep a safe distance from the robot at all times." },
        ],
      },
      {
        property: "software",
        value: "Updates over the internet; owners can develop their own software on a second onboard computer",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          { source: "a2-page", quote: "Continuous OTA Software Upgrade and Update" },
          { source: "a2-page", quote: "Intel Core i7 (user development)" },
        ],
      },
    ],
  },
  {
    format: "profile-draft-v1",
    prepared_on: "2026-12-31",
    notes: [
      "The page describes what Digit 5 will do. Earlier generations of Digit work at customer sites: don't use those deployments for this robot.",
      "Reach on the page has no definition (floor to hand, or arm length). Keep the maker's wording if you change it.",
    ],
    entity: {
      canonical_name: "Digit 5",
      slug: "agility-digit-5",
      deployment_status_code: "announced",
      summary: "Digit 5 is the fifth generation of the humanoid robot made by Agility Robotics for moving goods in warehouses and factories.",
      non_affiliation_name: "Agility Robotics",
      categories: ["humanoid", "industrial"],
      body_form: "humanoid",
    },
    sources: [
      {
        key: "digit-5-page",
        url: "https://www.agilityrobotics.com/solutions/digit-5",
        publisher: "Agility Robotics",
        tier: "T2",
        fetch_mode: "full",
        what_to_copy: "The figures (payload, reach, run-to-charge ratio), the Integrated and Cooperative Safety passages, and the footnote.",
      },
    ],
    claims: [
      {
        property: "payload_kg",
        value: "23 kg (preliminary)",
        unit: "kg",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          { source: "digit-5-page", quote: "23kg/50lbs" },
        ],
      },
      {
        property: "reach_mm",
        value: "2,200 mm (preliminary)",
        unit: "mm",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          { source: "digit-5-page", quote: "2.2m/7.2ft" },
        ],
      },
      {
        property: "capability",
        value: "Designed to work without barriers around it, using software that detects people",
        evidence_class: "MD",
        confidence: "medium",
        capability_status: "claimed",
        capability_class: "autonomous-operation",
        quotes: [
          { source: "digit-5-page", quote: "Proprietary human detection software and functional safety behaviors are designed to render external barriers unnecessary" },
        ],
      },
      {
        property: "limitation",
        value: "The figures are estimates from pre-production robots",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          { source: "digit-5-page", quote: "Product specifications are preliminary estimates based on internal testing and benchmarking of pre-production hardware" },
        ],
      },
      {
        property: "limitation",
        value: "The maker says its safety features do not remove every risk",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          { source: "digit-5-page", quote: "Safety features do not eliminate all operational risk." },
        ],
      },
      {
        property: "software",
        value: "Fleet management software that connects to warehouse systems",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          { source: "digit-5-page", quote: "Digit will ship with fleet management software designed for intuitive integration" },
        ],
      },
    ],
  },
  {
    format: "profile-draft-v1",
    prepared_on: "2026-12-31",
    notes: [
      "The videos on the page are sped up (4 or 5 times). If you describe one, say so.",
    ],
    entity: {
      canonical_name: "Memo",
      slug: "sunday-memo",
      deployment_status_code: "pilot",
      summary: "Memo is a wheeled home robot with two arms, made by Sunday. It is being tried in family homes and is not on general sale.",
      non_affiliation_name: "Sunday",
      categories: ["domestic"],
      body_form: "mobile_manipulator",
    },
    sources: [
      {
        key: "memo-page",
        url: "https://www.sunday.ai/",
        publisher: "Sunday",
        tier: "T2",
        fetch_mode: "full",
        what_to_copy: "The introduction and the questions about buying Memo, its size, its speed and its stability.",
      },
    ],
    claims: [
      {
        property: "height_m",
        value: "About 4 ft (1.2 m) for most tasks; its arms reach up to 7 ft (2.1 m)",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          { source: "memo-page", quote: "or reach as tall as 7 feet with its arms" },
          { source: "memo-page", quote: "Memo rests at 4 feet" },
        ],
      },
      {
        property: "capability",
        value: "Folded and sorted laundry in homes it had not seen before",
        evidence_class: "MD",
        confidence: "medium",
        capability_status: "claimed",
        capability_class: "manipulation",
        quotes: [
          { source: "memo-page", quote: "Memo focused on one chore, which was laundry" },
        ],
      },
      {
        property: "autonomy",
        value: "The maker says it works by itself and does not need people to operate it remotely in the home",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          { source: "memo-page", quote: "does not need to learn through human tele-operation in your home" },
        ],
      },
      {
        property: "deployment",
        value: "In the homes of families who joined a trial, since autumn 2026",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          { source: "memo-page", quote: "Memo has been in homes since Fall 2026 through our Founding Family Beta" },
        ],
      },
      {
        property: "limitation",
        value: "Not on general sale",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          { source: "memo-page", quote: "Memo will go on general sale once what he learns in beta is built into production" },
        ],
      },
      {
        property: "software",
        value: "The maker's own AI, trained on movements recorded with a glove; software limits its speed",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          { source: "memo-page", quote: "the software sets hard limits on Memo" },
          { source: "memo-page", quote: "to distill millions of human movements into its onboard AI" },
        ],
      },
    ],
  },
  {
    format: "profile-draft-v1",
    prepared_on: "2026-12-31",
    notes: [
      "The 50,000 figure covers the maker's robots in general, not this model.",
    ],
    entity: {
      canonical_name: "Lely Astronaut A5 Next",
      slug: "lely-astronaut-a5-next",
      deployment_status_code: "commercially_available",
      summary: "Astronaut A5 Next is a milking robot made by Lely. Cows walk in when they choose, and an arm attaches the milking cups.",
      non_affiliation_name: "Lely",
      categories: ["agricultural"],
      body_form: "robot_arm",
    },
    sources: [
      {
        key: "astronaut-page",
        url: "https://www.lely.com/solutions/milking/astronaut/",
        publisher: "Lely",
        tier: "T2",
        fetch_mode: "full",
        what_to_copy: "The introduction, and the sections on the operating system, teat detection and price.",
      },
    ],
    claims: [
      {
        property: "capability",
        value: "Finds the teats with a laser and a camera to attach the milking cups",
        evidence_class: "MD",
        confidence: "medium",
        capability_status: "claimed",
        capability_class: "farm-work",
        quotes: [
          { source: "astronaut-page", quote: "combining the focus of the laser with the wide view of the camera" },
        ],
      },
      {
        property: "autonomy",
        value: "Cows decide when to be milked; the farmer follows the herd in an app",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          { source: "astronaut-page", quote: "letting them decide when to eat, drink, relax, or be milked" },
          { source: "astronaut-page", quote: "Stay in control of your herd with the Lely Horizon farm management application" },
        ],
      },
      {
        property: "deployment",
        value: "Dairy farms; the maker counts over 50,000 installed robots, not only this model",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          { source: "astronaut-page", quote: "over 50,000 installed robots" },
        ],
      },
      {
        property: "software",
        value: "AOS-2, its own operating system, and the Lely Horizon farm management app",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          { source: "astronaut-page", quote: "comes with a completely new operating system (AOS-2)" },
          { source: "astronaut-page", quote: "Lely Horizon farm management application" },
        ],
      },
    ],
  },
];

/** A prepared profile by its web address, or undefined. */
export function preparedProfile(slug: string): ProfileFile | undefined {
  return PREPARED_PROFILES.find((p) => p.entity.slug === slug);
}
