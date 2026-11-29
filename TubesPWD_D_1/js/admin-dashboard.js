const totalPurchases = document.getElementById("total-purchases");
const totalRentals = document.getElementById("total-rentals");
const totalProcessing = document.getElementById("total-processing");
const totalCompleted = document.getElementById("total-completed");
const transactionList = document.getElementById("transaction-list");
const menuLinks = document.querySelectorAll("menu-link");
const btnSignOut = document.querySelector("sign-out-button");
const btnViewAll = document.querySelector("view-all");

// navigasi sideBar menu
function navigateSidebar() {

    menuLinks.forEach(link => {link.addEventListener("click", function() {
            menuLinks.forEach(menu => {
                menu.classList.remove("active");
            });
            this.classList.add("active");
        });
    });
}

// logout
if(btnSignOut){
    btnSignOut.addEventListener("click", function () {
        if (confirm("Are you sure you want to sign out?")) {
            window.location.href = "logout.php";
        }
    });
}