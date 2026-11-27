import Link from "next/link";
import BackButton from "@/components/maps/BackButton";
import ClientNav from "@/components/maps/ClientNav";
import styles from "./sources.module.css";

export default function DataSources() {
  return <main className={styles.page}>
    <header className={styles.header}><Link href="/" className={styles.brand}>commi<span>.</span></Link><div className={styles.headerActions}><BackButton /><ClientNav /></div></header>
    <div className={styles.content}><h1>Data sources</h1>
      <section><h2>Community locations</h2><p>Ogun, Osun, Ondo, Ekiti and Oyo use named settlement points from <a href="https://www.arcgis.com/home/item.html?id=73d8522d1c4d4c75be6c10fa790c685c">GRID3 NGA – Settlement Names</a>, by GRID3 and eHealth Africa, licensed under <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>. Commi selects records by state and local government and displays their coordinates as approximate community locations.</p></section>
      <section><h2>Lagos communities</h2><p>Place names are from <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>, under the Open Database License. Their local government assignments are approximate matches using <a href="https://grid3.org/geospatial-data-nigeria">GRID3</a> operational boundaries.</p></section>
      <section><h2>Boundaries and map</h2><p>State boundaries use <a href="https://www.geoboundaries.org/">geoBoundaries</a> data, simplified for display. Local government assignment uses <a href="https://grid3.org/geospatial-data-nigeria">GRID3 Nigeria operational LGA boundaries</a> by eHealth Africa and Proxy Logics (2020), licensed under <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>. These operational boundaries are not a legal boundary determination. The map uses <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>, <a href="https://openmaptiles.org/">OpenMapTiles</a> and <a href="https://openfreemap.org/">OpenFreeMap</a>. Map attribution is also shown on the map.</p></section>
      <p>Settlement locations and administrative assignments are candidates for review; they are not verified community boundaries.</p>
    </div>
  </main>;
}
