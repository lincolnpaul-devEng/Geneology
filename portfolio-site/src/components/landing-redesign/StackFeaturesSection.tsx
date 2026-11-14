import InkOrbitFeatures from "@/components/ui/ink-orbit-features"

export function StackFeaturesSection() {
  return (
    <div className="framer-vayqfy-container" style={{ width: "100%" }}>
      <InkOrbitFeatures
        theme="dark"
        brand="Tedora"
        tag="Engineering Stack"
        title={"Polyglot *Delivery*\nAcross Every Surface"}
        collaboration={{
          title: "JavaScript · React · React Native",
          description:
            "Ship fast web apps and cross-platform mobile clients in JavaScript and React — shared patterns, one engineering language from browser to device.",
        }}
        reports={{
          title: "Flutter · Expo · Kotlin",
          description:
            "Native-feel mobile with Flutter and Expo, plus Kotlin when Android depth matters — production UIs that feel intentional on every platform.",
        }}
        integrations={{
          title: "Full-Stack Runtime Hub",
          description:
            "Node.js backends wired to the same product surfaces — APIs, realtime, and automation that keep web and mobile clients in sync.",
          tools: ["React", "Flutter", "Kotlin", "Node"],
        }}
        insights={{
          title: "Delivery Velocity",
          description:
            "Principal engineering leverage across JavaScript, Kotlin, React, React Native, Flutter, Expo, and Node.js — measured by shipped systems, not slide decks.",
          values: [18, 22, 21, 28, 27, 34, 38, 44, 48, 55, 61, 70],
          forecastFrom: 8,
        }}
      />
    </div>
  )
}
