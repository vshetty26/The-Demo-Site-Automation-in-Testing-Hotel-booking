package inncheck;

import java.time.Duration;
import java.time.LocalDate;
import org.openqa.selenium.By;
import org.openqa.selenium.JavascriptExecutor;
import org.openqa.selenium.WebDriver;
import org.openqa.selenium.support.ui.ExpectedConditions;
import org.openqa.selenium.support.ui.Select;
import org.openqa.selenium.support.ui.WebDriverWait;

final class BookingPage {
    private final WebDriver browser;
    private final WebDriverWait wait;
    private final By feedback = By.id("feedback");

    BookingPage(WebDriver browser, String baseUrl) {
        this.browser = browser;
        this.wait = new WebDriverWait(browser, Duration.ofSeconds(8));
        browser.get(baseUrl);
        wait.until(ExpectedConditions.visibilityOfElementLocated(By.id("booking-form")));
    }

    void selectRoom(String room) {
        new Select(browser.findElement(By.id("room"))).selectByValue(room);
    }

    void type(String id, String value) {
        var field = browser.findElement(By.id(id));
        field.clear();
        field.sendKeys(value);
    }

    void dates(LocalDate arrive, LocalDate depart) {
        // Set real date inputs in ISO form to avoid OS-locale-dependent keystrokes.
        setDate("arrive", arrive);
        setDate("depart", depart);
    }

    private void setDate(String field, LocalDate date) {
        ((JavascriptExecutor) browser).executeScript(
            "arguments[0].value=arguments[1]; arguments[0].dispatchEvent(new Event('input',{bubbles:true}));",
            browser.findElement(By.id(field)), date.toString());
    }

    void guest(String name, String email, int guests) {
        type("name", name);
        type("email", email);
        type("guests", Integer.toString(guests));
    }

    String roomList() {
        wait.until(ExpectedConditions.textToBePresentInElementLocated(By.id("room-list"), "Harbor Loft"));
        return browser.findElement(By.id("room-list")).getText();
    }

    String check() { return action("check"); }
    String book() { return action("book"); }

    private String action(String id) {
        var button = wait.until(ExpectedConditions.presenceOfElementLocated(By.id(id)));
        // Use JavaScript click to avoid viewport/overlay issues
        ((JavascriptExecutor) browser).executeScript("arguments[0].click();", button);
        return wait.until(driver -> {
            String text = driver.findElement(feedback).getText();
            return text.isBlank() ? null : text;
        });
    }
}
