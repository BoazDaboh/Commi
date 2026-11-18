"use client";

import { useId } from "react";
import boundary from "@/data/boundaries/lagos.json";
import { matchScore, type Community } from "@/lib/admin";
import styles from "./admin.module.css";

function project(latitude: number, longitude: number) {
  return [(longitude - 3.23) * 1420 + 35, (6.71 - latitude) * 900 + 15];
}

const statePath =
  boundary.geometry.coordinates[0]
    .map(([longitude, latitude], index) => {
      const [x, y] = project(latitude, longitude);
      return `${index ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ") + " Z";

export default function AdminMapPreview({
  communities,
  selected = ["power", "roads"],
  activeId,
  onSelect,
}: {
  communities: Community[];
  selected?: string[];
  activeId?: string;
  onSelect?: (id: string) => void;
}) {
  const id = useId();
  return (
    <div className={styles.mapIllustration}>
      <svg
        viewBox="0 0 600 350"
        aria-label="Schematic Lagos community match preview"
      >
        <defs>
          <pattern
            id={`${id}-grid`}
            width="46"
            height="46"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(-15)"
          >
            <path d="M46 0H0v46" fill="none" stroke="#fff" strokeWidth="1.6" />
          </pattern>
          <radialGradient id={`${id}-heat`}>
            <stop offset="0%" stopColor="#d83b18" stopOpacity=".64" />
            <stop offset="42%" stopColor="#ee7240" stopOpacity=".37" />
            <stop offset="100%" stopColor="#ffbb91" stopOpacity="0" />
          </radialGradient>
          <clipPath id={`${id}-clip`}>
            <path d={statePath} />
          </clipPath>
        </defs>
        <rect width="600" height="350" fill="#e4e9e4" />
        <path
          d="M300 165Q380 80 520 170L620 270V350H300Q380 240 300 165"
          fill="#d5e2e5"
        />
        <path d={statePath} fill="#edeee6" stroke="#d0d3c7" strokeWidth="1" />
        <rect
          width="600"
          height="350"
          fill={`url(#${id}-grid)`}
          clipPath={`url(#${id}-clip)`}
        />
        <g fill="none" stroke="#fff" strokeWidth="4" opacity=".8">
          <path d="M-10 98 158 121 190 220 244 263 373 307 610 308" />
          <path d="M120-10 174 102 235 145 327 125 520-10" />
          <path d="m46 264 135-51 95-41 200-16 144 40" />
        </g>
        <g clipPath={`url(#${id}-clip)`}>
          {communities.map((community) => {
            const score = matchScore(community, selected);
            const [x, y] = project(community.latitude, community.longitude);
            return score !== null ? (
              <circle
                key={community.id}
                cx={x}
                cy={y}
                r={35 + score * 0.5}
                fill={`url(#${id}-heat)`}
                opacity={0.4 + score / 150}
              />
            ) : null;
          })}
        </g>
        <text
          x="420"
          y="245"
          fill="#7b959b"
          fontSize="11"
          letterSpacing="2"
          transform="rotate(-12 420 245)"
        >
          LAGOS LAGOON
        </text>
        {communities.map((community) => {
          const [x, y] = project(community.latitude, community.longitude);
          const score = matchScore(community, selected);
          const active = activeId === community.id;
          return (
            <g
              key={community.id}
              role={onSelect ? "button" : undefined}
              tabIndex={onSelect ? 0 : undefined}
              aria-label={`${community.name}: ${score === null ? "incomplete data" : `${score}% preference match`}`}
              className={onSelect ? styles.mapMarker : undefined}
              onClick={() => onSelect?.(community.id)}
              onKeyDown={(event) => {
                if (onSelect && (event.key === "Enter" || event.key === " ")) {
                  event.preventDefault();
                  onSelect(community.id);
                }
              }}
            >
              <circle
                cx={x}
                cy={y}
                r={active ? 13 : 10}
                fill="#fff"
                opacity=".85"
              />
              <circle
                cx={x}
                cy={y}
                r={active ? 6 : 4}
                fill={community.status === "draft" ? "#70756e" : "#d83b18"}
                stroke="#fff"
                strokeWidth="1.5"
              />
              <text
                x={x + 15}
                y={y + 4}
                fontSize="12"
                fontWeight="550"
                fill="#343a32"
                paintOrder="stroke"
                stroke="#f4f4ed"
                strokeWidth="3"
                strokeLinejoin="round"
              >
                {community.name}
              </text>
            </g>
          );
        })}
        <text
          x="22"
          y="32"
          fill="#6e776e"
          fontSize="10"
          fontWeight="600"
          letterSpacing="2"
        >
          LAGOS STATE
        </text>
        <path d="m563 43 5-18 5 18-5-3Z" fill="#657063" />
        <text x="568" y="19" textAnchor="middle" fontSize="8" fill="#657063">
          N
        </text>
      </svg>
      <div className={styles.mapCaption}>
        <span>
          Schematic preview
          {communities.some(({ dataKind }) => dataKind === "demo")
            ? " · Demo data"
            : ""}
        </span>
        <a
          href="https://www.openstreetmap.org/copyright"
          target="_blank"
          rel="noopener noreferrer"
        >
          © OpenStreetMap
        </a>
      </div>
    </div>
  );
}
