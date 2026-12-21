import styles from "./TopBar.module.css"
import type {ReactNode} from "react"

type TopBarProps = {
    left: ReactNode,
    right?: ReactNode
}

export default function TopBar({left, right}:
TopBarProps){
    return (
        <header className={styles.topBar}>
            <div className={styles.left}>{left}</div>
            {right && <div className={styles.right}>
                {right}</div>}
        </header>
    )
}