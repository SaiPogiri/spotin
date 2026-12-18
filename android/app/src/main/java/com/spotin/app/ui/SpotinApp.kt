package com.spotin.app.ui

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.CalendarMonth
import androidx.compose.material.icons.rounded.Explore
import androidx.compose.material.icons.rounded.Home
import androidx.compose.material.icons.rounded.Movie
import androidx.compose.material.icons.rounded.Person
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationBarItemDefaults
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.navigation.NavDestination.Companion.hierarchy
import androidx.navigation.NavGraph.Companion.findStartDestination
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import com.spotin.app.data.SpotinRepository
import com.spotin.app.model.DetailContent
import com.spotin.app.model.SpotinUiState
import com.spotin.app.ui.components.SpotinDetailBottomSheet
import com.spotin.app.ui.screens.CalendarScreen
import com.spotin.app.ui.screens.EntertainmentScreen
import com.spotin.app.ui.screens.HomeScreen
import com.spotin.app.ui.screens.NearbyScreen
import com.spotin.app.ui.screens.ProfileScreen
import com.spotin.app.ui.theme.ElectricCyan
import com.spotin.app.ui.theme.ObsidianBg
import com.spotin.app.ui.theme.ObsidianSurface
import com.spotin.app.ui.theme.SpotinTextMuted
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

enum class SpotinTab(val route: String, val label: String, val icon: ImageVector) {
    HOME("home", "Home", Icons.Rounded.Home),
    ENTERTAINMENT("entertainment", "Watch", Icons.Rounded.Movie),
    NEARBY("nearby", "Nearby", Icons.Rounded.Explore),
    CALENDAR("calendar", "Calendar", Icons.Rounded.CalendarMonth),
    PROFILE("profile", "Profile", Icons.Rounded.Person),
}

class SpotinViewModel(
    private val repository: SpotinRepository = SpotinRepository(),
) : ViewModel() {
    private val _uiState = MutableStateFlow(SpotinUiState(isLoading = true))
    val uiState: StateFlow<SpotinUiState> = _uiState.asStateFlow()

    init {
        refresh(initial = true)
    }

    fun refresh(initial: Boolean = false) {
        viewModelScope.launch {
            _uiState.update {
                it.copy(
                    isLoading = initial && it.entertainment.isEmpty(),
                    isRefreshing = !initial,
                )
            }
            val payload = repository.loadCatalog()
            _uiState.update {
                it.copy(
                    isLoading = false,
                    isRefreshing = false,
                    entertainment = payload.entertainment,
                    newsUpdates = payload.newsUpdates,
                    nearbyItems = payload.nearbyItems,
                    liveHighlights = payload.liveHighlights,
                    statusBanner = if (payload.usingFeaturedPicks) "Featured picks for you" else null,
                )
            }
        }
    }

    fun toggleSaved(itemId: String) {
        _uiState.update { current ->
            val next = if (current.savedIds.contains(itemId)) {
                current.savedIds - itemId
            } else {
                current.savedIds + itemId
            }
            current.copy(savedIds = next)
        }
    }
}

@Composable
fun SpotinApp(viewModel: SpotinViewModel = viewModel()) {
    val navController = rememberNavController()
    val state by viewModel.uiState.collectAsState()
    var activeDetail by remember { mutableStateOf<DetailContent?>(null) }

    val backStackEntry by navController.currentBackStackEntryAsState()
    val currentDestination = backStackEntry?.destination

    Scaffold(
        containerColor = ObsidianBg,
        bottomBar = {
            NavigationBar(containerColor = ObsidianSurface) {
                SpotinTab.entries.forEach { tab ->
                    val selected = currentDestination?.hierarchy?.any { it.route == tab.route } == true
                    NavigationBarItem(
                        selected = selected,
                        onClick = {
                            navController.navigate(tab.route) {
                                popUpTo(navController.graph.findStartDestination().id) {
                                    saveState = true
                                }
                                launchSingleTop = true
                                restoreState = true
                            }
                        },
                        icon = { Icon(tab.icon, contentDescription = tab.label) },
                        label = { Text(tab.label) },
                        colors = NavigationBarItemDefaults.colors(
                            selectedIconColor = ObsidianBg,
                            selectedTextColor = ElectricCyan,
                            indicatorColor = ElectricCyan,
                            unselectedIconColor = SpotinTextMuted,
                            unselectedTextColor = SpotinTextMuted,
                        ),
                    )
                }
            }
        },
    ) { innerPadding ->
        Box(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding),
        ) {
            if (state.isLoading) {
                CircularProgressIndicator(
                    color = ElectricCyan,
                    modifier = Modifier.align(Alignment.Center),
                )
            } else {
                NavHost(
                    navController = navController,
                    startDestination = SpotinTab.HOME.route,
                ) {
                    composable(SpotinTab.HOME.route) {
                        HomeScreen(
                            state = state,
                            onRefresh = { viewModel.refresh(initial = false) },
                            onOpenDetail = { activeDetail = it },
                            onExploreEntertainment = {
                                navController.navigate(SpotinTab.ENTERTAINMENT.route) {
                                    popUpTo(navController.graph.findStartDestination().id) {
                                        saveState = true
                                    }
                                    launchSingleTop = true
                                    restoreState = true
                                }
                            },
                        )
                    }
                    composable(SpotinTab.ENTERTAINMENT.route) {
                        EntertainmentScreen(
                            state = state,
                            onOpenDetail = { activeDetail = it },
                        )
                    }
                    composable(SpotinTab.NEARBY.route) {
                        NearbyScreen(
                            state = state,
                            onOpenDetail = { activeDetail = it },
                        )
                    }
                    composable(SpotinTab.CALENDAR.route) {
                        CalendarScreen(
                            state = state,
                            onOpenDetail = { activeDetail = it },
                        )
                    }
                    composable(SpotinTab.PROFILE.route) {
                        ProfileScreen(
                            state = state,
                            onOpenDetail = { activeDetail = it },
                        )
                    }
                }
            }
        }
    }

    activeDetail?.let { detail ->
        val detailId = (detail as? DetailContent.TitleDetail)?.item?.id
        SpotinDetailBottomSheet(
            detail = detail,
            isSaved = detailId != null && state.savedIds.contains(detailId),
            onToggleSave = { viewModel.toggleSaved(it) },
            onDismiss = { activeDetail = null },
        )
    }
}
