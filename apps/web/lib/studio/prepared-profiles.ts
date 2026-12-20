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
    prepared_on: "2026-12-20",
    notes: [
      "Status: the page takes orders with a $200 deposit and describes “Early Access”. Keep “Announced” unless a source shows NEO being delivered to homes.",
      "The page gives height in feet and inches with curly quote marks, so height is left out. Weights are in pounds; the values give kilograms too.",
      "The autonomy claim matters for readers: tasks NEO doesn't know are done under remote supervision by 1X staff. Apply the autonomy rubric.",
    ],
    entity: {
      canonical_name: "NEO",
      slug: "1x-neo",
      deployment_status_code: "announced",
      summary: "NEO is a humanoid home robot made by 1X Technologies, sold for household chores. Tasks it cannot yet do alone can be done under remote supervision by 1X staff.",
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
        what_to_copy: "The Utility and Intelligence sections, “Scheduled Expert Mode”, and the Hardware list (Weight, Lift, Carry, Speed, Battery).",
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
        value: "Basic autonomy at first; for tasks it doesn't know, a 1X expert can supervise it remotely at scheduled times. Owners can also control it remotely.",
        evidence_class: "MD",
        confidence: "medium",
        quotes: [
          {
            source: "neo-page",
            quote: "NEO arrives with basic autonomy for early owners and grows in capability overtime.",
          },
          {
            source: "neo-page",
            quote: "an Expert from 1X can remotely supervise its actions at scheduled times",
          },
          {
            source: "neo-page",
            quote: "Pilot your NEO from anywhere in the world",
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
        value: "Redwood AI, 1X's generalist AI model, for learning tasks; a built-in large language model for conversation; phone app and remote piloting",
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
            quote: "Pilot your NEO from anywhere in the world through your Mobile App & VR device.",
          },
        ],
      },
    ],
  },
  {
    format: "profile-draft-v1",
    prepared_on: "2026-12-20",
    notes: [
      "Status: the page says Figure 03 is “now moving into the home” but does not say it can be bought or where it works. “Status unclear” until a source shows deployments or sales.",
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
      "Status: a section is headed “Mass Production and Delivery” but the page names no customers or numbers, and the specification table is an image. “Status unclear” until a source shows deliveries.",
      "“World's first” claims on the page are left out: they are the maker's marketing and cannot be checked here.",
    ],
    entity: {
      canonical_name: "Walker S2",
      slug: "ubtech-walker-s2",
      deployment_status_code: "status_unclear",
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
];

/** A prepared profile by its web address, or undefined. */
export function preparedProfile(slug: string): ProfileFile | undefined {
  return PREPARED_PROFILES.find((p) => p.entity.slug === slug);
}
