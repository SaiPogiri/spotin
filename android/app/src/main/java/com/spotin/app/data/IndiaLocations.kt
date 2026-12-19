package com.spotin.app.data

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.OkHttpClient
import okhttp3.Request
import org.json.JSONObject
import java.net.URLEncoder
import java.util.Locale
import java.util.concurrent.TimeUnit

data class ActiveLocation(
    val label: String,
    val city: String,
    val state: String? = null,
    val area: String? = null,
    val lat: Double? = null,
    val lng: Double? = null,
    val isDetected: Boolean = false,
)

data class LocationGroup(
    val id: String,
    val label: String,
    val cities: List<String>,
)

data class LanguageFilterOption(
    val code: String,
    val label: String,
)

object IndiaLocations {
    val groups: List<LocationGroup> = listOf(
        LocationGroup(
            id = "metros",
            label = "Major Metros",
            cities = listOf(
                "Hyderabad", "Bengaluru", "Chennai", "Mumbai", "Delhi NCR",
                "Kolkata", "Pune", "Ahmedabad", "Kochi",
            ),
        ),
        LocationGroup(
            id = "andhra",
            label = "Andhra Pradesh",
            cities = listOf(
                "Visakhapatnam", "Vijayawada", "Guntur", "Tirupati", "Rajahmundry",
                "Kakinada", "Nellore", "Kurnool", "Anantapur", "Kadapa",
                "Srikakulam", "Vizianagaram", "Eluru", "Ongole", "Tadepalligudem",
                "Bhimavaram", "Chittoor", "Machilipatnam",
            ),
        ),
        LocationGroup(
            id = "telangana",
            label = "Telangana",
            cities = listOf(
                "Hyderabad", "Secunderabad", "Warangal", "Nizamabad", "Karimnagar",
                "Khammam", "Nalgonda", "Mahbubnagar", "Siddipet", "Mancherial",
                "Adilabad",
            ),
        ),
        LocationGroup(
            id = "other",
            label = "Other Major Cities",
            cities = listOf(
                "Jaipur", "Lucknow", "Chandigarh", "Indore", "Bhopal", "Nagpur",
                "Surat", "Coimbatore", "Madurai", "Mysuru", "Mangaluru",
                "Bhubaneswar", "Guwahati", "Patna", "Ranchi", "Dehradun",
                "Thiruvananthapuram", "Goa (Panaji)",
            ),
        ),
    )

    val allCities: List<String> = groups.flatMap { it.cities }.distinct()

    val states: List<String> = listOf(
        "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chhattisgarh",
        "Delhi", "Goa", "Gujarat", "Haryana", "Himachal Pradesh",
        "Jammu and Kashmir", "Jharkhand", "Karnataka", "Kerala", "Ladakh",
        "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya", "Mizoram",
        "Nagaland", "Odisha", "Puducherry", "Punjab", "Rajasthan", "Sikkim",
        "Tamil Nadu", "Telangana", "Tripura", "Uttar Pradesh", "Uttarakhand",
        "West Bengal",
    )

    val languageOptions: List<LanguageFilterOption> = listOf(
        LanguageFilterOption("all", "All"),
        LanguageFilterOption("en", "English"),
        LanguageFilterOption("te", "Telugu"),
        LanguageFilterOption("ta", "Tamil"),
        LanguageFilterOption("hi", "Hindi"),
        LanguageFilterOption("ml", "Malayalam"),
        LanguageFilterOption("kn", "Kannada"),
    )

    private val languageSynonyms: Map<String, List<String>> = mapOf(
        "en" to listOf("en", "english", "hollywood", "international"),
        "te" to listOf("te", "telugu", "tollywood", "hyderabad", "andhra", "telangana"),
        "ta" to listOf("ta", "tamil", "kollywood", "chennai"),
        "hi" to listOf("hi", "hindi", "bollywood", "mumbai"),
        "ml" to listOf("ml", "malayalam", "mollywood", "kerala", "kochi"),
        "kn" to listOf("kn", "kannada", "sandalwood", "karnataka", "bengaluru"),
    )

    fun matchesLanguageFilter(
        itemLanguage: String?,
        textHint: String,
        selectedCode: String,
    ): Boolean {
        val normSel = selectedCode.trim().lowercase(Locale.ROOT)
        if (normSel.isEmpty() || normSel == "all") return true
        val aliases = languageSynonyms[normSel] ?: listOf(normSel)
        val langLower = itemLanguage.orEmpty().trim().lowercase(Locale.ROOT)
        if (langLower.isNotEmpty()) {
            if (aliases.any { langLower == it || langLower.contains(it) }) return true
        }
        val hayLower = textHint.lowercase(Locale.ROOT)
        return aliases.any { it.length > 2 && hayLower.contains(it) }
    }

    private val nominatimClient = OkHttpClient.Builder()
        .connectTimeout(5, TimeUnit.SECONDS)
        .readTimeout(6, TimeUnit.SECONDS)
        .build()

    private val reverseGeoCache = mutableMapOf<String, ActiveLocation>()

    /**
     * Keyless OpenStreetMap Nominatim reverse-geocoding.
     * Invoked strictly after explicit user click on "Use My Location".
     */
    suspend fun reverseGeocodeLocation(lat: Double, lng: Double): ActiveLocation =
        withContext(Dispatchers.IO) {
            val cacheKey = String.format(Locale.US, "%.2f,%.2f", lat, lng)
            synchronized(reverseGeoCache) {
                reverseGeoCache[cacheKey]?.let {
                    return@withContext it.copy(lat = lat, lng = lng, isDetected = true)
                }
            }
            try {
                val latEnc = URLEncoder.encode(String.format(Locale.US, "%.5f", lat), "UTF-8")
                val lonEnc = URLEncoder.encode(String.format(Locale.US, "%.5f", lng), "UTF-8")
                val req = Request.Builder()
                    .url("https://nominatim.openstreetmap.org/reverse?lat=$latEnc&lon=$lonEnc&format=jsonv2&addressdetails=1")
                    .header("User-Agent", "SpotinAndroid/1.0 (+https://spotin.spotinmyapps.workers.dev)")
                    .header("Accept", "application/json")
                    .build()
                nominatimClient.newCall(req).execute().use { res ->
                    if (!res.isSuccessful) throw IllegalStateException("HTTP ${res.code}")
                    val body = res.body?.string() ?: throw IllegalStateException("Empty body")
                    val addr = JSONObject(body).optJSONObject("address") ?: JSONObject()
                    val area = listOf("suburb", "neighbourhood", "quarter", "hamlet", "village")
                        .firstNotNullOfOrNull { key -> addr.optString(key).takeIf { it.isNotBlank() && it != "null" } }
                    val city = listOf("city", "town", "city_district", "county", "state_district")
                        .firstNotNullOfOrNull { key -> addr.optString(key).takeIf { it.isNotBlank() && it != "null" } }
                        ?: area
                        ?: "Current Location"
                    val state = addr.optString("state").takeIf { it.isNotBlank() && it != "null" }
                    val label = when {
                        area != null && !area.equals(city, ignoreCase = true) -> "$area, $city"
                        state != null && !state.equals(city, ignoreCase = true) -> "$city, $state"
                        else -> city
                    }
                    val result = ActiveLocation(
                        label = label,
                        city = city,
                        state = state,
                        area = area,
                        lat = lat,
                        lng = lng,
                        isDetected = true,
                    )
                    synchronized(reverseGeoCache) {
                        if (reverseGeoCache.size > 30) reverseGeoCache.clear()
                        reverseGeoCache[cacheKey] = result
                    }
                    result
                }
            } catch (_: Exception) {
                ActiveLocation(
                    label = "Current Location",
                    city = "India",
                    lat = lat,
                    lng = lng,
                    isDetected = true,
                )
            }
        }
}
