import NewPageForm from "./new-page-form/NewPageForm";
import PageList from "./page-list/PageList";
import { placeholderPages } from "./placeholderPages";
import styles from "./StartScreen.module.css";

// A server component: only the form and the list need the browser
export default function StartScreen() {
    return (
        <div className={styles.screen}>
            <div className={styles.intro}>
                <h1 className={styles.title}>Write a product page</h1>
                <p className={styles.lead}>
                    Draft it with AI or write it yourself. Copydesk checks the wording,
                    then your editor and legal sign it off.
                </p>
            </div>

            <NewPageForm />
            <PageList pages={placeholderPages} />
        </div>
    );
}
