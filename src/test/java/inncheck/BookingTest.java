package inncheck;

import com.aventstack.extentreports.ExtentReports;
import com.aventstack.extentreports.ExtentTest;
import com.aventstack.extentreports.reporter.ExtentSparkReporter;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.Base64;
import org.openqa.selenium.OutputType;
import org.openqa.selenium.TakesScreenshot;
import org.openqa.selenium.WebDriver;
import org.openqa.selenium.chrome.ChromeDriver;
import org.openqa.selenium.chrome.ChromeOptions;
import org.testng.ITestResult;
import org.testng.annotations.*;
import static org.testng.Assert.*;

public class BookingTest {
    private final Path evidence = Path.of("target", "evidence");
    private ExtentReports report;
    private ExtentTest result;
    private WebDriver browser;
    private BookingPage page;
    private LocalDate arrival;

    @BeforeClass public void reportSetup() throws IOException {
        Files.createDirectories(evidence.resolve("screenshots"));
        var spark = new ExtentSparkReporter(evidence.resolve("extent.html").toString());
        spark.config().setDocumentTitle("InnCheck • Case 44");
        spark.config().setReportName("Breakwater House booking QA");
        report = new ExtentReports();
        report.attachReporter(spark);
        Files.writeString(evidence.resolve("selenium.log"), "Case 44 | Selenium run\n");
    }

    @BeforeMethod public void open(java.lang.reflect.Method method) {
        result = report.createTest(method.getName());
        var options = new ChromeOptions();
        options.addArguments("--headless=new", "--no-sandbox", "--disable-dev-shm-usage", "--window-size=1280,1040");
        String binary = System.getenv("CHROME_BINARY");
        if (binary != null && !binary.isBlank()) options.setBinary(binary);
        String driver = System.getenv("CHROMEDRIVER");
        if (driver != null && !driver.isBlank()) System.setProperty("webdriver.chrome.driver", driver);
        browser = new ChromeDriver(options);
        String url = System.getenv().getOrDefault("HOTEL_URL", "http://127.0.0.1:8766");
        result.info("Open booking fixture at " + url);
        page = new BookingPage(browser, url);
        arrival = LocalDate.now().plusDays(30);
    }

    @AfterMethod(alwaysRun = true) public void close(ITestResult test) throws IOException {
        try {
            if (result == null) return;
            String status = test.isSuccess() ? "PASS" : test.getStatus() == ITestResult.SKIP ? "SKIP" : "FAIL";
            if (test.isSuccess()) result.pass("Assertions passed");
            else if (test.getStatus() == ITestResult.SKIP) result.skip("Test skipped");
            else result.fail(test.getThrowable());
            if (browser != null) {
                byte[] png = ((TakesScreenshot) browser).getScreenshotAs(OutputType.BYTES);
                Files.write(evidence.resolve("screenshots").resolve(test.getName() + ".png"), png);
                result.addScreenCaptureFromBase64String(Base64.getEncoder().encodeToString(png));
            }
            Files.writeString(evidence.resolve("selenium.log"),
                OffsetDateTime.now() + " " + status + " " + test.getName() + "\n",
                java.nio.file.StandardOpenOption.APPEND);
        } finally {
            if (browser != null) { browser.quit(); browser = null; }
        }
    }

    @AfterClass(alwaysRun = true) public void flush() {
        if (report != null) report.flush();
    }

    @Test public void S01_roomListShowsRatesAndCapacity() {
        String rooms = page.roomList();
        assertTrue(rooms.contains("Courtyard Studio") && rooms.contains("$95 per night"));
        assertTrue(rooms.contains("Harbor Loft") && rooms.contains("Up to 4 guests"));
    }

    @Test public void S02_availableRoomForFutureStay() {
        page.selectRoom("harbor");
        page.dates(arrival, arrival.plusDays(2));
        assertEquals(page.check(), "Room is available for these dates.");
    }

    @Test public void S03_departureMustFollowArrival() {
        page.dates(arrival, arrival);
        assertEquals(page.check(), "Departure must be after arrival.");
    }

    @Test public void S04_roomCapacityIsEnforced() {
        page.dates(arrival, arrival.plusDays(1));
        page.guest("Demo Guest", "guest@example.test", 3);
        assertEquals(page.book(), "This room allows 1 to 2 guests.");
    }

    @Test public void S05_invalidEmailIsRejected() {
        page.dates(arrival, arrival.plusDays(1));
        page.guest("Demo Guest", "not-an-email", 2);
        assertEquals(page.book(), "Enter a valid email address.");
    }

    @Test public void S06_bookingReturnsReferenceAndCorrectPrice() {
        page.dates(arrival.plusDays(10), arrival.plusDays(12));
        page.guest("Demo Guest", "guest@example.test", 2);
        assertTrue(page.book().matches("Booking confirmed · BH-[A-F0-9]{10} · Courtyard Studio · 2 night\\(s\\) · \\$190"));
    }
}
